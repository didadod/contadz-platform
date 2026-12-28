import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { buildJournalEntryForOrder } from "@/lib/accounting";
import { appendAuditLog, mutateDb } from "@/lib/db/store";
import { generateId, round2, toNumber } from "@/lib/utils";
import type { OrderStatus, PaymentMethod } from "@/lib/types";

const VALID_STATUSES = new Set<OrderStatus>([
  "PENDING",
  "CONFIRMED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "RETURNED",
]);

const VALID_PAYMENTS = new Set<PaymentMethod>([
  "COD",
  "BARIDIMOB",
  "CIB",
  "EDAHABIA",
  "BANK_TRANSFER",
  "CASH",
]);

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const rows = Array.isArray(body?.rows) ? body.rows : [];
    if (rows.length === 0) {
      return NextResponse.json(
        { error: "الملف لا يحتوي على صفوف صالحة للاستيراد." },
        { status: 400 }
      );
    }

    const result = await mutateDb((db) => {
      const tenantId = auth.user.tenantId;
      const now = new Date().toISOString();
      let imported = 0;

      for (const r of rows.slice(0, 500)) {
        const customerName = String(
          r.customerName || r["العميل"] || r.client || ""
        ).trim();
        if (!customerName) continue;

        const salePrice = round2(toNumber(r.salePrice ?? r["سعر البيع"] ?? r.total, 0));
        const purchaseCost = round2(
          toNumber(r.purchaseCost ?? r["تكلفة الشراء"] ?? r.cost, 0)
        );
        const rawStatus = String(r.status || r["الحالة"] || "PENDING")
          .trim()
          .toUpperCase() as OrderStatus;
        const status: OrderStatus = VALID_STATUSES.has(rawStatus)
          ? rawStatus
          : "PENDING";
        const rawPayment = String(r.paymentMethod || "COD")
          .trim()
          .toUpperCase() as PaymentMethod;
        const paymentMethod: PaymentMethod = VALID_PAYMENTS.has(rawPayment)
          ? rawPayment
          : "COD";

        const count = db.orders.filter((o) => o.tenantId === tenantId).length;
        const order = {
          id: generateId("ord"),
          tenantId,
          orderNumber:
            String(r.orderNumber || r["رقم الطلب"] || "").trim() ||
            `DZ-${String(count + 1).padStart(4, "0")}`,
          customerName,
          customerPhone: String(
            r.customerPhone || r["الهاتف"] || r.phone || ""
          ).trim(),
          wilaya: String(r.wilaya || r["الولاية"] || "16 - الجزائر").trim(),
          commune: String(r.commune || r["البلدية"] || "").trim(),
          items: [
            {
              name: String(r.productName || r["المنتج"] || "منتج").trim(),
              qty: Math.max(1, Math.round(toNumber(r.qty ?? r["الكمية"], 1))),
              unitSalePrice: salePrice,
              unitPurchaseCost: purchaseCost,
            },
          ],
          salePrice,
          purchaseCost,
          deliveryCompanyId: null,
          deliveryFee: round2(toNumber(r.deliveryFee ?? r["التوصيل"], 0)),
          commissionFee: round2(toNumber(r.commissionFee ?? 0, 0)),
          returnLoss: round2(toNumber(r.returnLoss ?? 0, 0)),
          packagingCost: round2(toNumber(r.packagingCost ?? 0, 0)),
          paymentMethod,
          status,
          cashCollected: status === "DELIVERED",
          cashTransferred: Boolean(r.cashTransferred),
          source: String(r.source || r["المصدر"] || "Import").trim(),
          returnReason: String(r.returnReason || "").trim() || undefined,
          orderDate: String(r.orderDate || now),
          createdAt: now,
          updatedAt: now,
        };

        db.orders.unshift(order);
        const jeCount = db.journalEntries.filter(
          (j) => j.tenantId === tenantId
        ).length;
        const je = buildJournalEntryForOrder(
          order,
          `JE-${String(jeCount + 1).padStart(4, "0")}`
        );
        if (je) db.journalEntries.unshift(je);
        imported++;
      }

      appendAuditLog(db, {
        tenantId,
        userId: auth.user.id,
        userEmail: auth.user.email,
        action: "IMPORT",
        entity: "ORDER",
        details: `استيراد ${imported} طلبية`,
      });

      return imported;
    });

    return NextResponse.json({ imported: result });
  } catch (err) {
    console.error("IMPORT ORDERS ERROR:", err);
    return NextResponse.json(
      { error: "حدث خطأ أثناء استيراد الطلبيات." },
      { status: 500 }
    );
  }
}
