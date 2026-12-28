"use client";

import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { Download, Printer } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatCurrency, formatPercent } from "@/lib/utils";
import type {
  CarrierAnalyticsRow,
  FinancialSummary,
  ProductProfitRow,
  ReturnsAnalytics,
} from "@/lib/accounting";

interface ReportsPayload {
  summary: FinancialSummary;
  productsReport: ProductProfitRow[];
  carriersReport: CarrierAnalyticsRow[];
  returnsReport: ReturnsAnalytics;
  expensesByCategory: Array<{ category: string; amount: number }>;
  inventoryValue: number;
}

export default function ReportsPage() {
  const { locale, t } = useApp();
  const [data, setData] = useState<ReportsPayload | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    const qs = new URLSearchParams();
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    fetch(`/api/reports?${qs.toString()}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d));
  }, [from, to]);

  const exportFullExcel = () => {
    if (!data) return;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([data.summary]),
      "Summary_PnL"
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(data.productsReport),
      "Products"
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(data.carriersReport),
      "Carriers"
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(data.expensesByCategory),
      "Expenses"
    );
    XLSX.writeFile(wb, "contadz-financial-report.xlsx");
  };

  return (
    <AppShell>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.reports}</h1>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input-field py-2 w-auto" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input-field py-2 w-auto" />
          <button onClick={exportFullExcel} className="btn-primary text-xs">
            <Download className="w-4 h-4" />
            تصدير Excel شامل
          </button>
          <button onClick={() => window.print()} className="btn-secondary text-xs">
            <Printer className="w-4 h-4" />
            طباعة / PDF
          </button>
        </div>
      </div>

      {!data ? (
        <div className="card p-10 text-center text-slate-500">{t.common.loading}</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-4">
              <p className="text-xs text-slate-500">رقم الأعمال</p>
              <p className="text-xl font-extrabold text-brand-green mt-1">
                {formatCurrency(data.summary.revenue, locale)}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-xs text-slate-500">صافي الربح الحقيقي</p>
              <p className="text-xl font-extrabold text-brand-blue mt-1">
                {formatCurrency(data.summary.netProfit, locale)}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-xs text-slate-500">صافي التدفق النقدي</p>
              <p className="text-xl font-extrabold text-slate-900 mt-1">
                {formatCurrency(data.summary.cashFlowNet, locale)}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-xs text-slate-500">قيمة المخزون الحالية (بالتكلفة)</p>
              <p className="text-xl font-extrabold text-slate-900 mt-1">
                {formatCurrency(data.inventoryValue, locale)}
              </p>
            </div>
          </div>

          <div className="card p-5">
            <h2 className="font-bold text-slate-900 mb-4">المصاريف حسب التصنيف</h2>
            <div className="h-60 w-full" dir="ltr">
              {data.expensesByCategory.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  {t.common.noData}
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.expensesByCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="amount" fill="#DC2626" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h2 className="font-bold text-slate-900">تقرير ربحية المنتجات</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs font-bold text-slate-600">
                  <tr>
                    <th className="p-3 text-start">المنتج</th>
                    <th className="p-3 text-start">مسلم</th>
                    <th className="p-3 text-start">مرتجع</th>
                    <th className="p-3 text-start">رقم الأعمال</th>
                    <th className="p-3 text-start">الربح الإجمالي</th>
                    <th className="p-3 text-start">الهامش</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.productsReport.length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-400">{t.common.noData}</td></tr>
                  ) : (
                    data.productsReport.map((p) => (
                      <tr key={p.name}>
                        <td className="p-3 font-semibold">{p.name}</td>
                        <td className="p-3">{p.unitsSold}</td>
                        <td className="p-3 text-brand-red">{p.unitsReturned}</td>
                        <td className="p-3">{formatCurrency(p.revenue, locale)}</td>
                        <td className="p-3 font-bold text-brand-green">{formatCurrency(p.grossProfit, locale)}</td>
                        <td className="p-3">{formatPercent(p.marginPct)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
