"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ContaDZLogo } from "@/components/ContaDZLogo";
import { useApp } from "@/components/AppProvider";
import { ALGERIAN_WILAYAS } from "@/lib/constants";
import type { PlanTier } from "@/lib/types";

function RegisterForm() {
  const { t, locale, refreshUser } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const initialPlan = (params.get("plan") as PlanTier) || "PROFESSIONAL";

  const [fullName, setFullName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [wilaya, setWilaya] = useState("16 - الجزائر");
  const [password, setPassword] = useState("");
  const [planTier, setPlanTier] = useState<PlanTier>(
    ["BASIC", "PROFESSIONAL", "ENTERPRISE"].includes(initialPlan)
      ? initialPlan
      : "PROFESSIONAL"
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          storeName,
          email,
          phone,
          wilaya,
          password,
          locale,
          planTier,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر إنشاء الحساب.");
        return;
      }
      await refreshUser();
      router.push("/dashboard");
    } catch {
      setError("حدث خطأ في الاتصال بالخادم.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-[#f4f7fb] via-white to-[#e8f4fc]">
      <div className="card w-full max-w-lg p-6 md:p-8 shadow-elevated">
        <div className="flex flex-col items-center mb-6">
          <Link href="/">
            <ContaDZLogo showTagline size="md" />
          </Link>
          <h1 className="text-xl font-bold text-slate-900 mt-4">{t.auth.register}</h1>
          <p className="text-xs text-slate-500 mt-1">
            14 يوم تجربة مجانية • عزل كامل وآمن للبيانات
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-brand-red-light text-brand-red text-sm font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-text">{t.auth.fullName}</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">{t.auth.storeName}</label>
              <input
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-text">{t.auth.email}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="name@store.dz"
              />
            </div>
            <div>
              <label className="label-text">{t.auth.phone}</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-field"
                placeholder="0550 00 00 00"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-text">{t.auth.wilaya}</label>
              <select
                value={wilaya}
                onChange={(e) => setWilaya(e.target.value)}
                className="input-field"
              >
                {ALGERIAN_WILAYAS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">الباقة التجريبية</label>
              <select
                value={planTier}
                onChange={(e) => setPlanTier(e.target.value as PlanTier)}
                className="input-field"
              >
                <option value="BASIC">Basic (1,500 دج/شهر)</option>
                <option value="PROFESSIONAL">Professional (3,000 دج/شهر)</option>
                <option value="ENTERPRISE">Enterprise (6,000 دج/شهر)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label-text">{t.auth.password} (8 أحرف على الأقل)</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              placeholder="••••••••"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? t.common.loading : t.auth.register}
          </button>
        </form>

        <p className="text-center text-sm text-slate-600 mt-5">
          <Link href="/login" className="text-brand-blue font-semibold hover:underline">
            {t.auth.haveAccount}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <RegisterForm />
    </Suspense>
  );
}
