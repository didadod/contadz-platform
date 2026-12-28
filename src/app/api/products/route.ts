import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";
import { generateId, round2 } from "@/lib/utils";

const productSchema = z.object({
  sku: z.string().min(1).max(60).optional(),
  name: z.string().min(1).max(160),
  category: z.string().max(80).default("عام"),
  supplierId: z.string().nullable().optional(),
  purchasePrice: z.number().min(0),
  salePrice: z.number().min(0),
  stockQty: z.number().int().min(0).default(0),
  minStockAlert: z.number().int().min(0).default(5),
});

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const db = await readDb();
  const tenantId = auth.user.tenantId;
  return NextResponse.json({
    products: db.products.filter((p) => p.tenantId === tenantId),
    suppliers: db.suppliers.filter((s) => s.tenantId === tenantId),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات المنتج غير صالحة." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const outcome = await mutateDb((db) => {
      const tenantId = auth.user.tenantId;
      const existing = db.products.filter((p) => p.tenantId === tenantId);
      const sub = db.subscriptions.find((s) => s.tenantId === tenantId);
      const plan = db.plans.find((p) => p.tier === (sub?.tier ?? "BASIC"));
      if (plan && plan.maxProducts > 0 && existing.length >= plan.maxProducts) {
        return {
          error: `وصلت للحد الأقصى للمنتجات (${plan.maxProducts}) في باقتك.`,
          status: 403 as const,
        };
      }

      const now = new Date().toISOString();
      const product = {
        id: generateId("prd"),
        tenantId,
        supplierId: data.supplierId ?? null,
        sku:
          data.sku?.trim() || `SKU-${String(existing.length + 1).padStart(4, "0")}`,
        name: data.name.trim(),
        category: data.category.trim() || "عام",
        purchasePrice: round2(data.purchasePrice),
        salePrice: round2(data.salePrice),
        stockQty: data.stockQty,
        minStockAlert: data.minStockAlert,
        createdAt: now,
        updatedAt: now,
      };
      db.products.unshift(product);

      appendAuditLog(db, {
        tenantId,
        userId: auth.user.id,
        userEmail: auth.user.email,
        action: "CREATE",
        entity: "PRODUCT",
        entityId: product.id,
        details: `إضافة منتج: ${product.name}`,
      });
      return { product, status: 201 as const };
    });

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json({ product: outcome.product }, { status: 201 });
  } catch (err) {
    console.error("CREATE PRODUCT ERROR:", err);
    return NextResponse.json({ error: "تعذر إضافة المنتج." }, { status: 500 });
  }
}
