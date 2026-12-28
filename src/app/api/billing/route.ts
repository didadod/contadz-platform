import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";
import { generateId } from "@/lib/utils";

const subscribeSchema = z.object({
  planTier: z.enum(["BASIC", "PROFESSIONAL", "ENTERPRISE"]),
  paymentProvider: z
    .enum(["CHARGILY", "CIB", "EDAHABIA", "BARIDIMOB", "MANUAL"])
    .default("MANUAL"),
});

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const db = await readDb();
  const tenantId = auth.user.tenantId;
  const subscription = db.subscriptions.find((s) => s.tenantId === tenantId);
  const invoices = db.invoices.filter((i) => i.tenantId === tenantId);
  const payments = db.payments.filter((p) => p.tenantId === tenantId);

  return NextResponse.json({
    subscription,
    plans: db.plans.filter((p) => p.isActive),
    invoices,
    payments,
    chargilyConfigured: Boolean(process.env.CHARGILY_API_KEY),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const outcome = await mutateDb((db) => {
    const tenantId = auth.user.tenantId;
    const plan = db.plans.find((p) => p.tier === parsed.data.planTier);
    if (!plan) return { error: "الباقة غير موجودة.", status: 404 as const };

    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const subIdx = db.subscriptions.findIndex((s) => s.tenantId === tenantId);

    const updatedSub = {
      id: subIdx >= 0 ? db.subscriptions[subIdx].id : generateId("sub"),
      tenantId,
      planId: plan.id,
      tier: plan.tier,
      status:
        parsed.data.paymentProvider === "MANUAL"
          ? ("ACTIVE" as const)
          : ("TRIALING" as const),
      trialEndsAt: null,
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: periodEnd.toISOString(),
      updatedAt: now.toISOString(),
    };

    if (subIdx >= 0) db.subscriptions[subIdx] = updatedSub;
    else db.subscriptions.push(updatedSub);

    const invCount = db.invoices.length;
    const invoice = {
      id: generateId("inv"),
      tenantId,
      invoiceNumber: `INV-${now.getFullYear()}-${String(invCount + 1).padStart(4, "0")}`,
      amountDzd: plan.priceDzd,
      planTier: plan.tier,
      status: "PAID" as const,
      issuedAt: now.toISOString(),
      dueAt: now.toISOString(),
    };
    db.invoices.unshift(invoice);

    const payment = {
      id: generateId("pay"),
      tenantId,
      amountDzd: plan.priceDzd,
      provider: parsed.data.paymentProvider,
      reference: `REF-${Date.now()}`,
      status: "COMPLETED" as const,
      paidAt: now.toISOString(),
    };
    db.payments.unshift(payment);

    appendAuditLog(db, {
      tenantId,
      userId: auth.user.id,
      userEmail: auth.user.email,
      action: "SUBSCRIPTION_UPDATE",
      entity: "SUBSCRIPTION",
      entityId: updatedSub.id,
      details: `تغيير الباقة إلى ${plan.tier} (${plan.priceDzd} DZD)`,
    });

    return { subscription: updatedSub, invoice, payment, status: 200 as const };
  });

  if ("error" in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }
  return NextResponse.json(outcome);
}
