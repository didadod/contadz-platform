"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { AuditLog, Plan } from "@/lib/types";

interface AdminPayload {
  stats: {
    totalTenants: number;
    totalUsers: number;
    activeSubscriptions: number;
    totalOrdersPlatform: number;
    totalRevenueDzd: number;
  };
  users: Array<{
    id: string;
    email: string;
    fullName: string;
    role: string;
    isActive: boolean;
    tenantName: string;
    planTier: string;
    subscriptionStatus: string;
    createdAt: string;
  }>;
  plans: Plan[];
  auditLogs: AuditLog[];
  platformSettings: {
    taxRateTva: number;
    allowNewRegistrations: boolean;
    defaultTrialDays: number;
    taxNote: string;
  };
}

export default function AdminPage() {
  const { user, locale, t } = useApp();
  const [data, setData] = useState<AdminPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin", { cache: "no-store" });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error || "صلاحيات مدير المنصة مطلوبة.");
      return;
    }
    setData(await res.json());
  }, []);

  useEffect(() => {
    if (user?.role === "ADMIN") void load();
    else if (user) setError("هذه الصفحة مخصصة لمالك المنصة (ADMIN) فقط.");
  }, [user, load]);

  const updatePlanPrice = async (planId: string, priceDzd: number) => {
    await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "plan", planId, priceDzd }),
    });
    setMsg("تم تحديث سعر الباقة.");
    await load();
  };

  const toggleUserActive = async (userId: string, isActive: boolean) => {
    await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "user", userId, isActive }),
    });
    await load();
  };

  return (
    <AppShell>
      <div className="mb-6 flex items-center gap-2.5">
        <ShieldCheck className="w-7 h-7 text-brand-blue" />
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.admin}</h1>
          <p className="text-xs text-slate-500">إدارة المستخدمين، الاشتراكات، الأسعار، وسجل العمليات</p>
        </div>
      </div>

      {error ? (
        <div className="card p-8 text-center text-brand-red font-bold">{error}</div>
      ) : !data ? (
        <div className="card p-10 text-center text-slate-500">{t.common.loading}</div>
      ) : (
        <div className="space-y-6">
          {msg && (
            <div className="p-3 rounded-xl bg-brand-green-light text-brand-green text-sm font-semibold">
              {msg}
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Stat label="المتاجر" value={String(data.stats.totalTenants)} />
            <Stat label="المستخدمون" value={String(data.stats.totalUsers)} />
            <Stat label="الاشتراكات النشطة" value={String(data.stats.activeSubscriptions)} />
            <Stat label="إجمالي طلبيات المنصة" value={String(data.stats.totalOrdersPlatform)} />
            <Stat label="إيرادات الاشتراكات" value={formatCurrency(data.stats.totalRevenueDzd, locale)} />
          </div>

          {/* Pricing Management */}
          <div className="card p-5">
            <h2 className="font-bold text-slate-900 mb-4">إدارة أسعار الباقات</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {data.plans.map((p) => (
                <div key={p.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="font-bold text-slate-900">{p.nameAr}</p>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      defaultValue={p.priceDzd}
                      id={`price-${p.id}`}
                      className="input-field py-1.5 text-sm"
                    />
                    <button
                      onClick={() => {
                        const el = document.getElementById(`price-${p.id}`) as HTMLInputElement;
                        void updatePlanPrice(p.id, Number(el?.value || p.priceDzd));
                      }}
                      className="btn-primary py-1.5 text-xs shrink-0"
                    >
                      حفظ
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Users Table */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h2 className="font-bold text-slate-900">المستخدمون والحسابات</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs font-bold text-slate-600">
                  <tr>
                    <th className="p-3 text-start">المستخدم</th>
                    <th className="p-3 text-start">المتجر</th>
                    <th className="p-3 text-start">الباقة</th>
                    <th className="p-3 text-start">الدور</th>
                    <th className="p-3 text-start">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="p-3">
                        <p className="font-bold text-slate-800">{u.fullName}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="p-3 text-xs">{u.tenantName}</td>
                      <td className="p-3 text-xs font-bold text-brand-blue">{u.planTier} ({u.subscriptionStatus})</td>
                      <td className="p-3 text-xs font-bold">{u.role}</td>
                      <td className="p-3">
                        {u.email === user?.email ? (
                          <span className="text-xs text-slate-400">الحساب الحالي</span>
                        ) : (
                          <button
                            onClick={() => toggleUserActive(u.id, !u.isActive)}
                            className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                              u.isActive ? "bg-green-100 text-brand-green" : "bg-red-100 text-brand-red"
                            }`}
                          >
                            {u.isActive ? "نشط" : "معطّل"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Audit Logs */}
          <div className="card p-5">
            <h2 className="font-bold text-slate-900 mb-3">سجل العمليات (Audit Log)</h2>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {data.auditLogs.length === 0 ? (
                <p className="text-sm text-slate-400">{t.common.noData}</p>
              ) : (
                data.auditLogs.map((log) => (
                  <div key={log.id} className="p-2.5 rounded-lg bg-slate-50 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-brand-blue">{log.action}</span>
                      <span className="mx-1.5 text-slate-300">•</span>
                      <span className="text-slate-700">{log.details || log.entity}</span>
                    </div>
                    <span className="text-slate-400 whitespace-nowrap">
                      {log.userEmail || "-"} • {formatDate(log.createdAt, locale)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-lg font-extrabold text-slate-900 mt-1 truncate">{value}</p>
    </div>
  );
}
