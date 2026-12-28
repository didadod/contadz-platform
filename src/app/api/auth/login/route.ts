import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  attachSessionCookie,
  createSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";
import type { SafeUser } from "@/lib/types";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "يرجى إدخال بريد إلكتروني وكلمة مرور صحيحين." },
        { status: 400 }
      );
    }

    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const db = await readDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === emailNormalized
    );
    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "بيانات الدخول غير صحيحة." },
        { status: 401 }
      );
    }

    const ok = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "بيانات الدخول غير صحيحة." },
        { status: 401 }
      );
    }

    const tenant = db.tenants.find((t) => t.id === user.tenantId);
    const sub = db.subscriptions.find((s) => s.tenantId === user.tenantId);

    const safeUser: SafeUser = {
      id: user.id,
      tenantId: user.tenantId,
      tenantName: tenant?.name ?? "ContaDZ Store",
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      locale: user.locale,
      planTier: sub?.tier ?? "BASIC",
      subscriptionStatus: sub?.status ?? "TRIALING",
      trialEndsAt: sub?.trialEndsAt ?? null,
    };

    await mutateDb((draft) => {
      appendAuditLog(draft, {
        tenantId: user.tenantId,
        userId: user.id,
        userEmail: user.email,
        action: "LOGIN",
        entity: "AUTH",
        details: "تسجيل دخول ناجح",
      });
    });

    const token = await createSessionToken({
      sub: user.id,
      tenantId: user.tenantId,
      role: user.role,
      email: user.email,
    });

    const res = NextResponse.json({ user: safeUser });
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("LOGIN ERROR:", err);
    return NextResponse.json(
      { error: "حدث خطأ أثناء تسجيل الدخول." },
      { status: 500 }
    );
  }
}
