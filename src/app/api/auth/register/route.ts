import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  attachSessionCookie,
  createSessionToken,
  hashPassword,
} from "@/lib/auth";
import { buildTenantScfAccounts, DEFAULT_PLANS } from "@/lib/constants";
import { appendAuditLog, appendNotification, mutateDb } from "@/lib/db/store";
import { generateId } from "@/lib/utils";
import type { SafeUser } from "@/lib/types";

const registerSchema = z.object({
  fullName: z.string().min(2).max(100),
  storeName: z.string().min(2).max(120),
  email: z.string().email().max(160),
  password: z.string().min(8).max(128),
  phone: z.string().max(30).optional(),
  wilaya: z.string().max(60).optional(),
  locale: z.enum(["ar", "fr", "en"]).default("ar"),
  planTier: z.enum(["BASIC", "PROFESSIONAL", "ENTERPRISE"]).default("PROFESSIONAL"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات غير صالحة.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const emailNormalized = data.email.trim().toLowerCase();
    const passwordHash = await hashPassword(data.password);

    const outcome = await mutateDb((db) => {
      if (!db.platformSettings.allowNewRegistrations) {
        return { error: "التسجيلات الجديدة متوقفة مؤقتاً.", status: 403 as const };
      }

      const exists = db.users.some(
        (u) => u.email.toLowerCase() === emailNormalized
      );
      if (exists) {
        return { error: "هذا البريد الإلكتروني مسجل مسبقاً.", status: 409 as const };
      }

      const now = new Date().toISOString();
      const tenantId = generateId("ten");
      const userId = generateId("usr");
      const plan =
        db.plans.find((p) => p.tier === data.planTier) ?? DEFAULT_PLANS[1];
      const trialDays = plan.trialDays || db.platformSettings.defaultTrialDays || 14;
      const trialEndsAt = new Date(
        Date.now() + trialDays * 24 * 60 * 60 * 1000
      ).toISOString();

      db.tenants.push({
        id: tenantId,
        name: data.storeName.trim(),
        currency: "DZD",
        locale: data.locale,
        wilaya: data.wilaya?.trim(),
        createdAt: now,
        updatedAt: now,
      });

      db.users.push({
        id: userId,
        tenantId,
        email: emailNormalized,
        passwordHash,
        fullName: data.fullName.trim(),
        phone: data.phone?.trim(),
        role: "USER",
        locale: data.locale,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });

      db.subscriptions.push({
        id: generateId("sub"),
        tenantId,
        planId: plan.id,
        tier: plan.tier,
        status: "TRIALING",
        trialEndsAt,
        currentPeriodStart: now,
        currentPeriodEnd: trialEndsAt,
        updatedAt: now,
      });

      // Initialize Algerian SCF Chart of Accounts for this tenant
      db.scfAccounts.push(...buildTenantScfAccounts(tenantId));

      appendNotification(db, {
        tenantId,
        title: "مرحباً بك في ContaDZ!",
        message: `تم تفعيل الفترة التجريبية المجانية (${trialDays} يوماً) لباقة ${plan.nameAr}.`,
        level: "success",
      });

      appendAuditLog(db, {
        tenantId,
        userId,
        userEmail: emailNormalized,
        action: "REGISTER",
        entity: "USER",
        entityId: userId,
        details: `إنشاء حساب ومتجر جديد: ${data.storeName}`,
      });

      const safeUser: SafeUser = {
        id: userId,
        tenantId,
        tenantName: data.storeName.trim(),
        email: emailNormalized,
        fullName: data.fullName.trim(),
        phone: data.phone?.trim(),
        role: "USER",
        locale: data.locale,
        planTier: plan.tier,
        subscriptionStatus: "TRIALING",
        trialEndsAt,
      };

      return { user: safeUser, status: 201 as const };
    });

    if ("error" in outcome) {
      return NextResponse.json(
        { error: outcome.error },
        { status: outcome.status }
      );
    }

    const token = await createSessionToken({
      sub: outcome.user.id,
      tenantId: outcome.user.tenantId,
      role: outcome.user.role,
      email: outcome.user.email,
    });

    const res = NextResponse.json({ user: outcome.user }, { status: 201 });
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("REGISTER ERROR:", err);
    return NextResponse.json(
      { error: "حدث خطأ أثناء إنشاء الحساب." },
      { status: 500 }
    );
  }
}
