import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const db = await readDb();
  const totalRevenueDzd = db.payments
    .filter((p) => p.status === "COMPLETED")
    .reduce((s, p) => s + p.amountDzd, 0);

  const safeUsers = db.users.map((u) => {
    const tenant = db.tenants.find((t) => t.id === u.tenantId);
    const sub = db.subscriptions.find((s) => s.tenantId === u.tenantId);
    return {
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      isActive: u.isActive,
      tenantName: tenant?.name ?? "-",
      planTier: sub?.tier ?? "BASIC",
      subscriptionStatus: sub?.status ?? "TRIALING",
      createdAt: u.createdAt,
    };
  });

  return NextResponse.json({
    stats: {
      totalTenants: db.tenants.length,
      totalUsers: db.users.length,
      activeSubscriptions: db.subscriptions.filter(
        (s) => s.status === "ACTIVE" || s.status === "TRIALING"
      ).length,
      totalOrdersPlatform: db.orders.length,
      totalRevenueDzd,
    },
    users: safeUsers,
    plans: db.plans,
    payments: db.payments.slice(0, 50),
    auditLogs: db.auditLogs.slice(0, 100),
    platformSettings: db.platformSettings,
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await req.json();

  const updated = await mutateDb((db) => {
    if (body.type === "plan" && body.planId) {
      const plan = db.plans.find((p) => p.id === body.planId);
      if (plan) {
        if (typeof body.priceDzd === "number" && body.priceDzd >= 0) {
          plan.priceDzd = Math.round(body.priceDzd);
        }
        if (typeof body.trialDays === "number" && body.trialDays >= 0) {
          plan.trialDays = Math.round(body.trialDays);
        }
        if (typeof body.isActive === "boolean") {
          plan.isActive = body.isActive;
        }
      }
    }

    if (body.type === "user" && body.userId) {
      const u = db.users.find((x) => x.id === body.userId);
      if (u && u.id !== auth.user.id) {
        if (typeof body.isActive === "boolean") u.isActive = body.isActive;
        if (body.role === "USER" || body.role === "ADMIN") u.role = body.role;
      }
    }

    if (body.type === "settings" && body.settings) {
      db.platformSettings = {
        ...db.platformSettings,
        ...body.settings,
      };
    }

    appendAuditLog(db, {
      tenantId: auth.user.tenantId,
      userId: auth.user.id,
      userEmail: auth.user.email,
      action: "ADMIN_UPDATE",
      entity: String(body.type || "PLATFORM").toUpperCase(),
      details: "تحديث إعدادات المنصة من لوحة الإدارة",
    });

    return { ok: true };
  });

  return NextResponse.json(updated);
}
