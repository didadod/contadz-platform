import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { buildJournalEntryForOrder } from "@/lib/accounting";
import { appendAuditLog, appendNotification, mutateDb, readDb } from "@/lib/db/store";
import { csvEscape, generateId, round2 } from "@/lib/utils";

const orderItemSchema = z.object({
  productId: z.string().optional(),
  name: z.string().min(1),
  qty: z.number().int().positive(),
  unitSalePrice: z.number().min(0),
  unitPurchaseCost: z.number().min(0),
});

const createOrderSchema = z.object({
  orderNumber: z.string().min(1).max(60).optional(),
  customerName: z.string().min(1).max(120),
  customerPhone: z.string().min(6).max(30),
  wilaya: z.string().min(1).max(80),
  commune: z.string().max(80).default(""),
  items: z.array(orderItemSchema).min(1),
  salePrice: z.number().min(0).optional(),
  purchaseCost: z.number().min(0).optional(),
  deliveryCompanyId: z.string().nullable().optional(),
  deliveryFee: z.number().min(0).default(0),
  commissionFee: z.number().min(0).default(0),
  returnLoss: z.number().min(0).default(0),
  packagingCost: z.number().min(0).default(0),
  paymentMethod: z
    .enum(["COD", "BARIDIMOB", "CIB", "EDAHABIA", "BANK_TRANSFER", "CASH"])
    .default("COD"),
  status: z
    .enum(["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"])
    .default("PENDING"),
  cashCollected: z.boolean().default(false),
  cashTransferred: z.boolean().default(false),
  source: z.string().max(60).default("Facebook"),
  returnReason: z.string().max(180).optional(),
  orderDate: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const search = (searchParams.get("q") || "").trim().toLowerCase();
  const format = searchParams.get("format");

  const db = await readDb();
  let orders = db.orders.filter((o) => o.tenantId === auth.user.tenantId);

  if (status && status !== "ALL") {
    orders = orders.filter((o) => o.status === status);
  }
  if (search) {
    orders = orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(search) ||
        o.customerName.toLowerCase().includes(search) ||
        o.customerPhone.toLowerCase().includes(search) ||
        o.wilaya.toLowerCase().includes(search)
    );
  }

  orders.sort(
    (a, b) =>
      new Date(b.orderDate || b.createdAt).getTime() -
      new Date(a.orderDate || a.createdAt).getTime()
  );

  if (format === "csv") {
    const header = [
      "orderNumber",
      "orderDate",
      "customerName",
      "customerPhone",
      "wilaya",
      "commune",
      "salePrice",
      "purchaseCost",
      "deliveryFee",
      "commissionFee",
      "packagingCost",
      "returnLoss",
      "paymentMethod",
      "status",
      "source",
      "returnReason",
    ].join(",");
    const rows = orders.map((o) =>
      [
        o.orderNumber,
        o.orderDate.slice(0, 10),
        o.customerName,
        o.customerPhone,
        o.wilaya,
        o.commune,
        o.salePrice,
        o.purchaseCost,
        o.deliveryFee,
        o.commissionFee,
        o.packagingCost,
        o.returnLoss,
        o.paymentMethod,
        o.status,
        o.source,
        o.returnReason || "",
      ]
        .map(csvEscape)
        .join(",")
    );
    return new NextResponse("\uFEFF" + [header, ...rows].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="contadz-orders.csv"',
      },
    });
  }

  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات الطلبية غير صالحة.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const outcome = await mutateDb((db) => {
      const tenantId = auth.user.tenantId;
      const sub = db.subscriptions.find((s) => s.tenantId === tenantId);
      const plan = db.plans.find((p) => p.tier === (sub?.tier ?? "BASIC"));
      const existingCount = db.orders.filter(
        (o) => o.tenantId === tenantId
      ).length;
      if (plan && plan.maxOrders > 0 && existingCount >= plan.maxOrders) {
        return {
          error: `وصلت للحد الأقصى للطلبيات (${plan.maxOrders}) في باقة ${plan.nameAr}. يرجى الترقية.`,
          status: 403 as const,
        };
      }

      const computedSale = round2(
        data.items.reduce((s, i) => s + i.qty * i.unitSalePrice, 0)
      );
      const computedCost = round2(
        data.items.reduce((s, i) => s + i.qty * i.unitPurchaseCost, 0)
      );

      const carrier = data.deliveryCompanyId
        ? db.deliveryCompanies.find(
            (c) => c.id === data.deliveryCompanyId && c.tenantId === tenantId
          )
        : undefined;

      const salePrice = data.salePrice ?? computedSale;
      const purchaseCost = data.purchaseCost ?? computedCost;
      const commissionFee =
        data.commissionFee > 0
          ? data.commissionFee
          : carrier
          ? round2((salePrice * carrier.commissionRate) / 100)
          : 0;

      const now = new Date().toISOString();
      const orderNumber =
        data.orderNumber?.trim() ||
        `DZ-${String(existingCount + 1).padStart(4, "0")}`;

      const order = {
        id: generateId("ord"),
        tenantId,
        orderNumber,
        customerName: data.customerName.trim(),
        customerPhone: data.customerPhone.trim(),
        wilaya: data.wilaya.trim(),
        commune: data.commune.trim(),
        items: data.items,
        salePrice: round2(salePrice),
        purchaseCost: round2(purchaseCost),
        deliveryCompanyId: carrier?.id ?? null,
        deliveryCompanyName: carrier?.name,
        deliveryFee: round2(data.deliveryFee || carrier?.defaultFee || 0),
        commissionFee: round2(commissionFee),
        returnLoss: round2(
          data.status === "RETURNED"
            ? data.returnLoss || carrier?.returnFee || data.deliveryFee || 0
            : data.returnLoss
        ),
        packagingCost: round2(data.packagingCost),
        paymentMethod: data.paymentMethod,
        status: data.status,
        cashCollected:
          data.status === "DELIVERED" ? true : Boolean(data.cashCollected),
        cashTransferred: Boolean(data.cashTransferred),
        source: data.source,
        returnReason: data.returnReason?.trim(),
        orderDate: data.orderDate || now,
        createdAt: now,
        updatedAt: now,
      };

      db.orders.unshift(order);

      // Update inventory stock if delivered & linked to productId
      if (order.status === "DELIVERED") {
        for (const item of order.items) {
          if (item.productId) {
            const p = db.products.find(
              (pr) => pr.id === item.productId && pr.tenantId === tenantId
            );
            if (p) {
              p.stockQty = Math.max(0, p.stockQty - item.qty);
              p.updatedAt = now;
              if (p.stockQty <= p.minStockAlert) {
                appendNotification(db, {
                  tenantId,
                  title: "تنبيه مخزون منخفض",
                  message: `المنتج "${p.name}" وصل إلى ${p.stockQty} وحدة.`,
                  level: "warning",
                });
              }
            }
          }
        }
      }

      // Auto-generate balanced SCF journal entry when DELIVERED or RETURNED
      const jeCount = db.journalEntries.filter(
        (j) => j.tenantId === tenantId
      ).length;
      const je = buildJournalEntryForOrder(
        order,
        `JE-${String(jeCount + 1).padStart(4, "0")}`
      );
      if (je) {
        db.journalEntries.unshift(je);
      }

      appendAuditLog(db, {
        tenantId,
        userId: auth.user.id,
        userEmail: auth.user.email,
        action: "CREATE",
        entity: "ORDER",
        entityId: order.id,
        details: `إنشاء الطلبية ${order.orderNumber} (${order.status})`,
      });

      return { order, status: 201 as const };
    });

    if ("error" in outcome) {
      return NextResponse.json(
        { error: outcome.error },
        { status: outcome.status }
      );
    }
    return NextResponse.json({ order: outcome.order }, { status: 201 });
  } catch (err) {
    console.error("CREATE ORDER ERROR:", err);
    return NextResponse.json(
      { error: "حدث خطأ أثناء إنشاء الطلبية." },
      { status: 500 }
    );
  }
}
