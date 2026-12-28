import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { buildJournalEntryForOrder } from "@/lib/accounting";
import { appendAuditLog, mutateDb } from "@/lib/db/store";
import { round2 } from "@/lib/utils";

const patchSchema = z.object({
  customerName: z.string().min(1).max(120).optional(),
  customerPhone: z.string().min(6).max(30).optional(),
  wilaya: z.string().max(80).optional(),
  commune: z.string().max(80).optional(),
  salePrice: z.number().min(0).optional(),
  purchaseCost: z.number().min(0).optional(),
  deliveryFee: z.number().min(0).optional(),
  commissionFee: z.number().min(0).optional(),
  returnLoss: z.number().min(0).optional(),
  packagingCost: z.number().min(0).optional(),
  status: z
    .enum(["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"])
    .optional(),
  cashCollected: z.boolean().optional(),
  cashTransferred: z.boolean().optional(),
  returnReason: z.string().max(180).optional(),
  source: z.string().max(60).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id } = await params;

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات التحديث غير صالحة." },
        { status: 400 }
      );
    }

    const outcome = await mutateDb((db) => {
      const idx = db.orders.findIndex(
        (o) => o.id === id && o.tenantId === auth.user.tenantId
      );
      if (idx === -1) {
        return { error: "الطلبية غير موجودة.", status: 404 as const };
      }

      const prev = db.orders[idx];
      const next = {
        ...prev,
        ...parsed.data,
        updatedAt: new Date().toISOString(),
      };
      if (next.salePrice !== undefined) next.salePrice = round2(next.salePrice);
      if (next.purchaseCost !== undefined) next.purchaseCost = round2(next.purchaseCost);
      if (next.status === "DELIVERED" && prev.status !== "DELIVERED") {
        next.cashCollected = true;
      }
      db.orders[idx] = next;

      // Sync SCF journal entry if status changed to DELIVERED or RETURNED
      if (
        prev.status !== next.status &&
        (next.status === "DELIVERED" || next.status === "RETURNED")
      ) {
        // Avoid duplicate journal entries for same order
        db.journalEntries = db.journalEntries.filter(
          (j) => !(j.tenantId === auth.user.tenantId && j.sourceId === next.id && j.sourceType === "ORDER")
        );
        const jeCount = db.journalEntries.filter(
          (j) => j.tenantId === auth.user.tenantId
        ).length;
        const je = buildJournalEntryForOrder(
          next,
          `JE-${String(jeCount + 1).padStart(4, "0")}`
        );
        if (je) db.journalEntries.unshift(je);
      }

      appendAuditLog(db, {
        tenantId: auth.user.tenantId,
        userId: auth.user.id,
        userEmail: auth.user.email,
        action: "UPDATE",
        entity: "ORDER",
        entityId: id,
        details: `تحديث الطلبية ${next.orderNumber} (${prev.status} -> ${next.status})`,
      });

      return { order: next, status: 200 as const };
    });

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json({ order: outcome.order });
  } catch (err) {
    console.error("PATCH ORDER ERROR:", err);
    return NextResponse.json({ error: "تعذر تحديث الطلبية." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id } = await params;

  const outcome = await mutateDb((db) => {
    const target = db.orders.find(
      (o) => o.id === id && o.tenantId === auth.user.tenantId
    );
    if (!target) {
      return { error: "الطلبية غير موجودة.", status: 404 as const };
    }
    db.orders = db.orders.filter(
      (o) => !(o.id === id && o.tenantId === auth.user.tenantId)
    );
    db.journalEntries = db.journalEntries.filter(
      (j) => !(j.tenantId === auth.user.tenantId && j.sourceId === id && j.sourceType === "ORDER")
    );
    appendAuditLog(db, {
      tenantId: auth.user.tenantId,
      userId: auth.user.id,
      userEmail: auth.user.email,
      action: "DELETE",
      entity: "ORDER",
      entityId: id,
      details: `حذف الطلبية ${target.orderNumber}`,
    });
    return { ok: true, status: 200 as const };
  });

  if ("error" in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }
  return NextResponse.json({ ok: true });
}
