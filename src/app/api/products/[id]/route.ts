import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { mutateDb } from "@/lib/db/store";
import { round2 } from "@/lib/utils";

const patchProductSchema = z.object({
  name: z.string().min(1).max(160).optional(),
  category: z.string().max(80).optional(),
  purchasePrice: z.number().min(0).optional(),
  salePrice: z.number().min(0).optional(),
  stockQty: z.number().int().min(0).optional(),
  minStockAlert: z.number().int().min(0).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id } = await params;

  const body = await req.json();
  const parsed = patchProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات غير صالحة." }, { status: 400 });
  }

  const outcome = await mutateDb((db) => {
    const idx = db.products.findIndex(
      (p) => p.id === id && p.tenantId === auth.user.tenantId
    );
    if (idx === -1) return { error: "المنتج غير موجود.", status: 404 as const };
    const next = {
      ...db.products[idx],
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };
    if (parsed.data.purchasePrice !== undefined)
      next.purchasePrice = round2(parsed.data.purchasePrice);
    if (parsed.data.salePrice !== undefined)
      next.salePrice = round2(parsed.data.salePrice);
    db.products[idx] = next;
    return { product: next, status: 200 as const };
  });

  if ("error" in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }
  return NextResponse.json({ product: outcome.product });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id } = await params;

  await mutateDb((db) => {
    db.products = db.products.filter(
      (p) => !(p.id === id && p.tenantId === auth.user.tenantId)
    );
  });
  return NextResponse.json({ ok: true });
}
