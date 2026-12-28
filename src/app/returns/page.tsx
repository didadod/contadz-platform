"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatCurrency, formatPercent } from "@/lib/utils";
import type { ReturnsAnalytics } from "@/lib/accounting";

export default function ReturnsPage() {
  const { locale, t } = useApp();
  const [returnsData, setReturnsData] = useState<ReturnsAnalytics | null>(null);
  const [rate, setRate] = useState(0);

  useEffect(() => {
    fetch("/api/returns", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setReturnsData(d.returns);
          setRate(d.returnRatePct || 0);
        }
      });
  }, []);

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold text-slate-900 mb-6">{t.nav.returns}</h1>

      {!returnsData ? (
        <div className="card p-10 text-center text-slate-500">{t.common.loading}</div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="card p-5 border-s-4 border-brand-red">
              <p className="text-xs font-semibold text-slate-500">إجمالي المرتجعات</p>
              <p className="text-3xl font-extrabold text-brand-red mt-1">
                {returnsData.totalReturned}
              </p>
            </div>
            <div className="card p-5 border-s-4 border-amber-500">
              <p className="text-xs font-semibold text-slate-500">نسبة المرتجعات</p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">
                {formatPercent(rate)}
              </p>
            </div>
            <div className="card p-5 border-s-4 border-brand-red">
              <p className="text-xs font-semibold text-slate-500">إجمالي الخسائر الناتجة</p>
              <p className="text-3xl font-extrabold text-brand-red mt-1">
                {formatCurrency(returnsData.totalReturnLoss, locale)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <BreakdownCard
              title="أسباب الإرجاع"
              items={returnsData.byReason.map((r) => ({
                label: r.reason,
                count: r.count,
                loss: formatCurrency(r.loss, locale),
              }))}
              emptyText={t.common.noData}
            />
            <BreakdownCard
              title="المنتجات الأكثر إرجاعاً"
              items={returnsData.byProduct.map((r) => ({
                label: r.name,
                count: r.count,
                loss: formatCurrency(r.loss, locale),
              }))}
              emptyText={t.common.noData}
            />
            <BreakdownCard
              title="الولايات الأعلى في الإرجاع"
              items={returnsData.byWilaya.map((r) => ({
                label: r.wilaya,
                count: r.count,
                loss: formatCurrency(r.loss, locale),
              }))}
              emptyText={t.common.noData}
            />
          </div>
        </>
      )}
    </AppShell>
  );
}

function BreakdownCard({
  title,
  items,
  emptyText,
}: {
  title: string;
  items: Array<{ label: string; count: number; loss: string }>;
  emptyText: string;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 mb-4">
        <RotateCcw className="w-4 h-4 text-brand-red" />
        <h2 className="font-bold text-slate-900">{title}</h2>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-8">{emptyText}</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((it, idx) => (
            <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-800 truncate">{it.label}</p>
                <p className="text-xs text-slate-500">{it.count} حالة</p>
              </div>
              <span className="text-xs font-bold text-brand-red whitespace-nowrap">
                -{it.loss}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
