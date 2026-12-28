"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { ContaDZLogo } from "@/components/ContaDZLogo";
import { useApp } from "@/components/AppProvider";

export default function LoginPage() {
  const { t, refreshUser } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر تسجيل الدخول.");
        return;
      }
      await refreshUser();
      router.push(data.user?.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch {
      setError("حدث خطأ في الاتصال بالخادم.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-[#f4f7fb] via-white to-[#e8f4fc]">
      <div className="card w-full max-w-md p-6 md:p-8 shadow-elevated">
        <div className="flex flex-col items-center mb-6">
          <Link href="/">
            <ContaDZLogo showTagline size="lg" />
          </Link>
          <h1 className="text-xl font-bold text-slate-900 mt-5">{t.auth.login}</h1>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-brand-red-light text-brand-red text-sm font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label-text">{t.auth.email}</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute top-3 start-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field ps-10"
                placeholder="name@store.dz"
              />
            </div>
          </div>

          <div>
            <label className="label-text">{t.auth.password}</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field ps-10"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? t.common.loading : t.auth.login}
          </button>
        </form>

        <p className="text-center text-sm text-slate-600 mt-6">
          <Link href="/register" className="text-brand-blue font-semibold hover:underline">
            {t.auth.noAccount}
          </Link>
        </p>
      </div>
    </div>
  );
}
