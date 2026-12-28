"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trophy } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatCurrency, formatPercent } from "@/lib/utils";
import type { CarrierAnalyticsRow } from "@/lib/accounting";

export default function DeliveryPage() {
  const { locale, t } = useApp();
  const [analytics, setAnalytics] = useState<CarrierAnalyticsRow[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [defaultFee, setDefaultFee] = useState(600);
  const [returnFee, setReturnFee] = useState(400);
  const [commissionRate, setCommissionRate] = useState(0);
  const [settlementDays, setSettlementDays] = useState(5);
  const [contactPhone, setContactPhone] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/delivery", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setAnalytics(d.analytics || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/delivery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        defaultFee: Number(defaultFee),
        returnFee: Number(returnFee),
        commissionRate: Number(commissionRate),
        settlementDays: Number(settlementDays),
        contactPhone,
      }),
    });
    if (res.ok) {
      setName("");
      setContactPhone("");
      setShowForm(false);
      await load();
    }
  };

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.delivery}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            محرك مقارنة الأداء، نسب التسليم، والمستحقات غير المحولة
          </p>
        </div>
        <button onClick={() => setShowForm((v) => !v)} className="btn-primary text-xs">
          <Plus className="w-4 h-4" />
          إضافة شركة توصيل
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="card p-5 mb-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="label-text">اسم الشركة * (مثال: Yalidine, ZR Express)</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-text">تكلفة التوصيل الافتراضية (دج)</label>
              <input type="number" min={0} value={defaultFee} onChange={(e) => setDefaultFee(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">رسوم المرتجع (دج)</label>
              <input type="number" min={0} value={returnFee} onChange={(e) => setReturnFee(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">نسبة العمولة (%)</label>
              <input type="number" min={0} max={100} step="0.1" value={commissionRate} onChange={(e) => setCommissionRate(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">مدة تحويل الأموال (أيام)</label>
              <input type="number" min={0} value={settlementDays} onChange={(e) => setSettlementDays(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">هاتف التواصل</label>
              <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="input-field" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">إلغاء</button>
            <button type="submit" className="btn-success">حفظ الشركة</button>
          </div>
        </form>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
              <tr>
                <th className="p-3 text-start">الشركة</th>
                <th className="p-3 text-start">الطلبيات</th>
                <th className="p-3 text-start">نسبة النجاح</th>
                <th className="p-3 text-start">نسبة المرتجعات</th>
                <th className="p-3 text-start">المحصلة</th>
                <th className="p-3 text-start">المحولة</th>
                <th className="p-3 text-start">غير المحولة</th>
                <th className="p-3 text-start">التقييم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analytics.length === 0 ? (
                <tr><td colSpan={8} className="p-10 text-center text-slate-400">{t.common.noData}</td></tr>
              ) : (
                analytics.map((c, idx) => (
                  <tr key={c.id}>
                    <td className="p-3 font-bold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        {idx === 0 && <Trophy className="w-4 h-4 text-amber-500" />}
                        {c.name}
                      </span>
                      <div className="text-[11px] font-normal text-slate-400">
                        تحويل خلال {c.settlementDays} أيام
                      </div>
                    </td>
                    <td className="p-3">{c.totalOrders} ({c.deliveredOrders}✓ / {c.returnedOrders}↩)</td>
                    <td className="p-3 font-bold text-brand-green">{formatPercent(c.successRatePct)}</td>
                    <td className="p-3 font-bold text-brand-red">{formatPercent(c.returnRatePct)}</td>
                    <td className="p-3">{formatCurrency(c.collectedAmount, locale)}</td>
                    <td className="p-3 text-brand-green font-semibold">{formatCurrency(c.transferredAmount, locale)}</td>
                    <td className="p-3 text-amber-700 font-bold">{formatCurrency(c.pendingAmount, locale)}</td>
                    <td className="p-3">
                      <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-brand-blue-light text-brand-blue">
                        {c.score}/100
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
