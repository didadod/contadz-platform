"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Printer } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { FinancialSummary, LedgerAccountSummary } from "@/lib/accounting";
import type { JournalEntry, ScfAccount } from "@/lib/types";

interface AccountingData {
  summary: FinancialSummary;
  accounts: ScfAccount[];
  journalEntries: JournalEntry[];
  ledger: LedgerAccountSummary[];
  taxNote: string;
  taxRateTva: number;
}

export default function AccountingPage() {
  const { locale, t } = useApp();
  const [data, setData] = useState<AccountingData | null>(null);
  const [tab, setTab] = useState<"pnl" | "journal" | "ledger" | "scf">("pnl");
  const [showManual, setShowManual] = useState(false);
  const [desc, setDesc] = useState("");
  const [debitAcc, setDebitAcc] = useState("623");
  const [creditAcc, setCreditAcc] = useState("530");
  const [amount, setAmount] = useState(0);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/accounting", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const dAcc = data?.accounts.find((a) => a.code === debitAcc);
    const cAcc = data?.accounts.find((a) => a.code === creditAcc);
    const res = await fetch("/api/accounting", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        description: desc,
        lines: [
          {
            accountCode: debitAcc,
            accountName: dAcc?.nameAr || debitAcc,
            debit: Number(amount),
            credit: 0,
          },
          {
            accountCode: creditAcc,
            accountName: cAcc?.nameAr || creditAcc,
            debit: 0,
            credit: Number(amount),
          },
        ],
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      setErr(j.error || "تعذر تسجيل القيد.");
      return;
    }
    setDesc("");
    setAmount(0);
    setShowManual(false);
    await load();
  };

  const s = data?.summary;

  return (
    <AppShell>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {t.nav.accounting}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {data?.taxNote || "النظام المحاسبي المالي الجزائري SCF — قيد مزدوج متوازن تلقائياً"}
          </p>
        </div>
        <div className="flex gap-2 no-print">
          <button onClick={() => setShowManual((v) => !v)} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            قيد يومية يدوي
          </button>
          <button onClick={() => window.print()} className="btn-secondary text-xs">
            <Printer className="w-4 h-4" />
            PDF
          </button>
        </div>
      </div>

      {showManual && data && (
        <form onSubmit={submitManual} className="card p-5 mb-6 space-y-4 no-print">
          <h2 className="font-bold text-slate-900">تسجيل قيد محاسبي مزدوج (متوازن)</h2>
          {err && <div className="p-2.5 rounded-lg bg-brand-red-light text-brand-red text-xs">{err}</div>}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2">
              <label className="label-text">البيان / الوصف *</label>
              <input required value={desc} onChange={(e) => setDesc(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-text">المبلغ (دج) *</label>
              <input type="number" min={1} required value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">الحساب المدين (Debit)</label>
              <select value={debitAcc} onChange={(e) => setDebitAcc(e.target.value)} className="input-field">
                {data.accounts.map((a) => (
                  <option key={a.code} value={a.code}>{a.code} - {a.nameAr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">الحساب الدائن (Credit)</label>
              <select value={creditAcc} onChange={(e) => setCreditAcc(e.target.value)} className="input-field">
                {data.accounts.map((a) => (
                  <option key={a.code} value={a.code}>{a.code} - {a.nameAr}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowManual(false)} className="btn-secondary">إلغاء</button>
            <button type="submit" className="btn-success">حفظ القيد المتوازن</button>
          </div>
        </form>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-5 no-print">
        {[
          { id: "pnl", label: "حساب النتائج والتدفقات" },
          { id: "journal", label: `دفتر اليومية (${data?.journalEntries.length ?? 0})` },
          { id: "ledger", label: "دفتر الأستاذ" },
          { id: "scf", label: "دليل الحسابات SCF" },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
              tab === item.id
                ? "bg-brand-blue text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {!data || !s ? (
        <div className="card p-10 text-center text-slate-500">{t.common.loading}</div>
      ) : tab === "pnl" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="card p-5 space-y-2.5">
            <h2 className="font-bold text-slate-900 border-b border-slate-100 pb-2">
              حساب النتائج (الربح المحاسبي)
            </h2>
            <Row label="رقم الأعمال (المبيعات المسلمة)" value={formatCurrency(s.revenue, locale)} tone="green" />
            <Row label="(-) تكلفة البضاعة المباعة (COGS)" value={formatCurrency(s.cogs, locale)} />
            <Row label="= الربح الإجمالي" value={formatCurrency(s.grossProfit, locale)} bold />
            <Row label="(-) تكاليف التوصيل" value={formatCurrency(s.deliveryCosts, locale)} />
            <Row label="(-) عمولات شركات التوصيل" value={formatCurrency(s.carrierCommissions, locale)} />
            <Row label="(-) مصاريف الإشهار" value={formatCurrency(s.adSpend, locale)} />
            <Row label="(-) مصاريف التغليف" value={formatCurrency(s.packagingCosts, locale)} />
            <Row label="(-) خسائر المرتجعات" value={formatCurrency(s.returnLosses, locale)} tone="red" />
            <Row label="(-) المصاريف التشغيلية الأخرى" value={formatCurrency(s.operatingExpenses, locale)} />
            <div className="pt-3 border-t border-slate-200">
              <Row
                label="= صافي الربح الحقيقي"
                value={formatCurrency(s.netProfit, locale)}
                tone={s.netProfit >= 0 ? "green" : "red"}
                bold
              />
            </div>
          </div>

          <div className="card p-5 space-y-2.5">
            <h2 className="font-bold text-slate-900 border-b border-slate-100 pb-2">
              التمييز بين الربح المحاسبي والتدفق النقدي
            </h2>
            <Row label="الربح المحاسبي (على أساس الاستحقاق)" value={formatCurrency(s.netProfit, locale)} bold tone="blue" />
            <Row label="الأموال المحصلة فعلياً" value={formatCurrency(s.collectedCash, locale)} tone="green" />
            <Row label="المستحقات غير المحولة لدى شركات التوصيل" value={formatCurrency(s.cashWithCarriers, locale)} tone="red" />
            <Row label="صافي التدفق النقدي المتاح" value={formatCurrency(s.cashFlowNet, locale)} bold />
            <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
              <strong>ملاحظة جبائية:</strong> نسبة الرسم على القيمة المضافة (TVA) المرجعية الحالية في الإعدادات هي <strong>{data.taxRateTva}%</strong>، ويمكن تحديثها من لوحة إدارة المنصة وفق قانون المالية الساري.
            </div>
          </div>
        </div>
      ) : tab === "journal" ? (
        <div className="space-y-4">
          {data.journalEntries.length === 0 ? (
            <div className="card p-10 text-center text-slate-400">{t.common.noData}</div>
          ) : (
            data.journalEntries.map((je) => (
              <div key={je.id} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-100">
                  <div>
                    <span className="font-bold text-brand-blue">{je.entryNumber}</span>
                    <span className="mx-2 text-slate-300">|</span>
                    <span className="text-sm font-semibold text-slate-800">{je.description}</span>
                  </div>
                  <span className="text-xs text-slate-500">
                    {formatDate(je.entryDate, locale)} • {je.sourceType}
                  </span>
                </div>
                <table className="w-full text-xs">
                  <thead className="text-slate-500">
                    <tr>
                      <th className="py-1 text-start">رقم الحساب</th>
                      <th className="py-1 text-start">اسم الحساب</th>
                      <th className="py-1 text-start">مدين (Debit)</th>
                      <th className="py-1 text-start">دائن (Credit)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {je.lines.map((l, idx) => (
                      <tr key={idx} className="border-t border-slate-50">
                        <td className="py-1.5 font-mono font-bold">{l.accountCode}</td>
                        <td className="py-1.5">{l.accountName}</td>
                        <td className="py-1.5 text-brand-green font-semibold">
                          {l.debit > 0 ? formatCurrency(l.debit, locale) : "—"}
                        </td>
                        <td className="py-1.5 text-brand-red font-semibold">
                          {l.credit > 0 ? formatCurrency(l.credit, locale) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
          )}
        </div>
      ) : tab === "ledger" ? (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
              <tr>
                <th className="p-3 text-start">رمز الحساب</th>
                <th className="p-3 text-start">اسم الحساب</th>
                <th className="p-3 text-start">مجموع المدين</th>
                <th className="p-3 text-start">مجموع الدائن</th>
                <th className="p-3 text-start">الرصيد</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.ledger.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-slate-400">{t.common.noData}</td></tr>
              ) : (
                data.ledger.map((row) => (
                  <tr key={row.accountCode}>
                    <td className="p-3 font-mono font-bold">{row.accountCode}</td>
                    <td className="p-3">{row.accountName}</td>
                    <td className="p-3 text-brand-green font-semibold">{formatCurrency(row.totalDebit, locale)}</td>
                    <td className="p-3 text-brand-red font-semibold">{formatCurrency(row.totalCredit, locale)}</td>
                    <td className="p-3 font-bold">{formatCurrency(row.balance, locale)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
              <tr>
                <th className="p-3 text-start">الرمز (SCF)</th>
                <th className="p-3 text-start">التسمية بالعربية</th>
                <th className="p-3 text-start">Désignation (FR)</th>
                <th className="p-3 text-start">الطبيعة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.accounts.map((a) => (
                <tr key={a.code}>
                  <td className="p-3 font-mono font-bold text-brand-blue">{a.code}</td>
                  <td className="p-3 font-medium">{a.nameAr}</td>
                  <td className="p-3 text-slate-500">{a.nameFr}</td>
                  <td className="p-3 text-xs font-bold">{a.type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}

function Row({
  label,
  value,
  tone,
  bold,
}: {
  label: string;
  value: string;
  tone?: "green" | "red" | "blue";
  bold?: boolean;
}) {
  const color =
    tone === "green"
      ? "text-brand-green"
      : tone === "red"
      ? "text-brand-red"
      : tone === "blue"
      ? "text-brand-blue"
      : "text-slate-900";
  return (
    <div className={`flex items-center justify-between text-sm ${bold ? "font-extrabold" : "font-medium"}`}>
      <span className="text-slate-700">{label}</span>
      <span className={color}>{value}</span>
    </div>
  );
}
