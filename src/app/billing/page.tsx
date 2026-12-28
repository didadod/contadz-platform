"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, CreditCard } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Invoice, Payment, Plan, PlanTier, Subscription } from "@/lib/types";

interface BillingPayload {
  subscription: Subscription | null;
  plans: Plan[];
  invoices: Invoice[];
  payments: Payment[];
  chargilyConfigured: boolean;
}

export default function BillingPage() {
  const { locale, t, refreshUser } = useApp();
  const [data, setData] = useState<BillingPayload | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [provider, setProvider] = useState("CHARGILY");

  const load = useCallback(async () => {
    const res = await fetch("/api/billing", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const subscribe = async (planTier: PlanTier) => {
    setMsg(null);
    const res = await fetch("/api/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planTier, paymentProvider: provider }),
    });
    const j = await res.json();
    if (!res.ok) {
      setMsg(j.error || "تعذر تحديث الاشتراك.");
      return;
    }
    setMsg(`تم تحديث باقتك إلى ${planTier} وإصدار الفاتورة ${j.invoice.invoiceNumber}.`);
    await refreshUser();
    await load();
  };

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.billing}</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          جاهز للربط مع بوابات الدفع الجزائرية: Chargily Pay / CIB / الذهبية / بريدي موب.
        </p>
      </div>

      {msg && (
        <div className="mb-4 p-3 rounded-xl bg-brand-green-light text-brand-green text-sm font-semibold">
          {msg}
        </div>
      )}

      {!data ? (
        <div className="card p-10 text-center text-slate-500">{t.common.loading}</div>
      ) : (
        <div className="space-y-6">
          <div className="card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">الاشتراك الحالي</p>
              <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                {data.subscription?.tier ?? "BASIC"}{" "}
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-brand-blue-light text-brand-blue ms-1">
                  {data.subscription?.status ?? "TRIALING"}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-slate-400" />
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="input-field py-2 w-auto text-xs"
              >
                <option value="CHARGILY">Chargily Pay (CIB / Edahabia)</option>
                <option value="BARIDIMOB">BaridiMob</option>
                <option value="CIB">CIB</option>
                <option value="EDAHABIA">Edahabia</option>
                <option value="MANUAL">تحويل بنكي / يدوي</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {data.plans.map((p) => {
              const isCurrent = data.subscription?.tier === p.tier;
              const isPro = p.tier === "PROFESSIONAL";
              const name = locale === "ar" ? p.nameAr : locale === "fr" ? p.nameFr : p.nameEn;
              const feats = locale === "ar" ? p.featuresAr : locale === "fr" ? p.featuresFr : p.featuresEn;
              return (
                <div key={p.id} className={`card overflow-hidden flex flex-col ${isPro ? "ring-2 ring-brand-green-dark" : ""}`}>
                  <div className={`p-5 text-white text-center ${isPro ? "bg-[#0F3D25]" : "bg-[#0B7EC8]"}`}>
                    <h3 className="font-bold text-lg">{name}</h3>
                    <p className="text-2xl font-extrabold mt-1">{formatCurrency(p.priceDzd, locale)}</p>
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <ul className="space-y-2 flex-1 mb-5">
                      {feats.map((f, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                          <Check className="w-3.5 h-3.5 text-brand-green shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      onClick={() => subscribe(p.tier)}
                      className={isPro ? "btn-success w-full text-xs" : "btn-primary w-full text-xs"}
                    >
                      {isCurrent ? "تجديد الباقة" : "اختيار / ترقية"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card p-5">
              <h2 className="font-bold text-slate-900 mb-3">الفواتير</h2>
              {data.invoices.length === 0 ? (
                <p className="text-sm text-slate-400">{t.common.noData}</p>
              ) : (
                <div className="space-y-2">
                  {data.invoices.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-xs">
                      <div>
                        <p className="font-bold text-slate-800">{inv.invoiceNumber}</p>
                        <p className="text-slate-500">{formatDate(inv.issuedAt, locale)} • {inv.planTier}</p>
                      </div>
                      <span className="font-bold text-brand-green">{formatCurrency(inv.amountDzd, locale)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-5">
              <h2 className="font-bold text-slate-900 mb-3">سجل المدفوعات</h2>
              {data.payments.length === 0 ? (
                <p className="text-sm text-slate-400">{t.common.noData}</p>
              ) : (
                <div className="space-y-2">
                  {data.payments.map((pay) => (
                    <div key={pay.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-xs">
                      <div>
                        <p className="font-bold text-slate-800">{pay.provider}</p>
                        <p className="text-slate-500">{pay.reference} • {formatDate(pay.paidAt, locale)}</p>
                      </div>
                      <span className="font-bold text-slate-900">{formatCurrency(pay.amountDzd, locale)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
