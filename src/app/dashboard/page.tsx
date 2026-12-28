"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Package,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
  Truck,
  Wallet,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatCurrency, formatPercent } from "@/lib/utils";
import type { FinancialSummary } from "@/lib/accounting";
import type { Order } from "@/lib/types";

interface DashboardPayload {
  summary: FinancialSummary;
  monthlySeries: Array<{
    month: string;
    revenue: number;
    expenses: number;
    netProfit: number;
  }>;
  lowStockCount: number;
  recentOrders: Order[];
}

export default function DashboardPage() {
  const { locale, t } = useApp();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (from) qs.set("from", from);
      if (to) qs.set("to", to);
      const res = await fetch(`/api/dashboard?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const s = data?.summary;
  const pieData = s
    ? [
        { name: locale === "ar" ? "الإيرادات" : "Revenus", value: Math.max(0, s.revenue), color: "#15803D" },
        { name: locale === "ar" ? "التكاليف والمصاريف" : "Charges", value: Math.max(0, s.cogs + s.totalExpenses), color: "#DC2626" },
      ]
    : [];

  const orderStatusData = s
    ? [
        { name: locale === "ar" ? "مسلمة" : "Livrées", value: s.deliveredOrders, fill: "#15803D" },
        { name: locale === "ar" ? "مرتجعة" : "Retours", value: s.returnedOrders, fill: "#DC2626" },
        { name: locale === "ar" ? "ملغاة" : "Annulées", value: s.cancelledOrders, fill: "#64748B" },
        { name: locale === "ar" ? "قيد المعالجة" : "En cours", value: s.pendingOrders + s.confirmedOrders + s.shippedOrders, fill: "#0B7EC8" },
      ]
    : [];

  return (
    <AppShell>
      {/* Header & Date Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {t.nav.dashboard}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {locale === "ar"
              ? "الأداء المالي الحقيقي بناءً على بيانات متجرك الفعلية"
              : "Performance financière réelle basée sur vos données"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="input-field py-2 w-auto"
            aria-label={t.common.from}
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="input-field py-2 w-auto"
            aria-label={t.common.to}
          />
          {(from || to) && (
            <button
              onClick={() => {
                setFrom("");
                setTo("");
              }}
              className="btn-secondary py-2 text-xs"
            >
              {t.common.reset}
            </button>
          )}
        </div>
      </div>

      {loading || !s ? (
        <div className="card p-12 text-center text-slate-500">{t.common.loading}</div>
      ) : (
        <>
          {/* Hero 3 Color-Coded KPI Cards (directly matching attached mobile dashboard IMG-20261228-WA0008.jpg) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="rounded-2xl bg-[#0B7EC8] text-white p-5 shadow-elevated">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-blue-100">
                  {locale === "ar" ? "صافي الربح الحقيقي" : "Bénéfice Net Réel"}
                </span>
                <TrendingUp className="w-5 h-5 text-blue-100" />
              </div>
              <div className="text-3xl font-extrabold">
                {formatCurrency(s.netProfit, locale)}
              </div>
              <div className="text-xs text-blue-100 mt-2">
                {locale === "ar" ? "هامش الربح:" : "Marge:"} {formatPercent(s.profitMarginPct)}
              </div>
            </div>

            <div className="rounded-2xl bg-[#DC2626] text-white p-5 shadow-elevated">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-red-100">
                  {locale === "ar" ? "إجمالي المصاريف والتكاليف" : "Total Dépenses & COGS"}
                </span>
                <ArrowDownRight className="w-5 h-5 text-red-100" />
              </div>
              <div className="text-3xl font-extrabold">
                {formatCurrency(s.totalExpenses + s.cogs, locale)}
              </div>
              <div className="text-xs text-red-100 mt-2">
                {locale === "ar" ? "المصاريف:" : "Charges:"} {formatCurrency(s.totalExpenses, locale)} | COGS: {formatCurrency(s.cogs, locale)}
              </div>
            </div>

            <div className="rounded-2xl bg-[#15803D] text-white p-5 shadow-elevated">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-green-100">
                  {locale === "ar" ? "رقم الأعمال (المسلمة)" : "Chiffre d'affaires"}
                </span>
                <ArrowUpRight className="w-5 h-5 text-green-100" />
              </div>
              <div className="text-3xl font-extrabold">
                {formatCurrency(s.revenue, locale)}
              </div>
              <div className="text-xs text-green-100 mt-2">
                {locale === "ar" ? "إجمالي المبيعات:" : "Ventes brutes:"} {formatCurrency(s.grossSales, locale)}
              </div>
            </div>
          </div>

          {/* Complete KPI Grid (all 13 required metrics) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
            <MetricCard
              label={locale === "ar" ? "إجمالي الطلبات" : "Total Commandes"}
              value={String(s.totalOrders)}
              icon={ShoppingBag}
              tone="blue"
            />
            <MetricCard
              label={locale === "ar" ? "الطلبات المسلمة" : "Livrées"}
              value={String(s.deliveredOrders)}
              icon={CheckCircle2}
              tone="green"
            />
            <MetricCard
              label={locale === "ar" ? "الطلبات الملغاة" : "Annulées"}
              value={String(s.cancelledOrders)}
              icon={XCircle}
              tone="slate"
            />
            <MetricCard
              label={locale === "ar" ? "الطلبات المرتجعة" : "Retournées"}
              value={`${s.returnedOrders} (${formatPercent(s.returnRatePct)})`}
              icon={RotateCcw}
              tone="red"
            />
            <MetricCard
              label={locale === "ar" ? "تكلفة البضاعة (COGS)" : "COGS"}
              value={formatCurrency(s.cogs, locale)}
              icon={Package}
              tone="slate"
            />
            <MetricCard
              label={locale === "ar" ? "الأموال المحصلة" : "Encaissé"}
              value={formatCurrency(s.collectedCash, locale)}
              icon={Wallet}
              tone="green"
            />
            <MetricCard
              label={locale === "ar" ? "لدى شركات التوصيل" : "Chez transporteurs"}
              value={formatCurrency(s.cashWithCarriers, locale)}
              icon={Truck}
              tone="blue"
            />
            <MetricCard
              label={locale === "ar" ? "هامش الربح" : "Marge nette"}
              value={formatPercent(s.profitMarginPct)}
              icon={DollarSign}
              tone={s.profitMarginPct >= 0 ? "green" : "red"}
            />
            <MetricCard
              label={locale === "ar" ? "نسبة المرتجعات" : "Taux de retour"}
              value={formatPercent(s.returnRatePct)}
              icon={RotateCcw}
              tone={s.returnRatePct > 25 ? "red" : "slate"}
            />
            <MetricCard
              label={locale === "ar" ? "تنبيهات المخزون" : "Stock bas"}
              value={String(data?.lowStockCount ?? 0)}
              icon={AlertTriangle}
              tone={(data?.lowStockCount ?? 0) > 0 ? "red" : "green"}
            />
          </div>

          {/* Empty state banner prompting merchant to add real data */}
          {s.totalOrders === 0 && s.totalExpenses === 0 && (
            <div className="card p-6 mb-6 border-dashed border-2 border-brand-blue/30 bg-brand-blue-light/40 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-slate-900">
                  {locale === "ar"
                    ? "حسابك جاهز! لا توجد بيانات وهمية."
                    : "Votre compte est prêt (aucune donnée fictive)."}
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  {locale === "ar"
                    ? "أضف أول طلبية أو استورد ملف Excel لبدء الحسابات المحاسبية والتقارير الحقيقية."
                    : "Ajoutez votre première commande ou importez un fichier Excel pour démarrer."}
                </p>
              </div>
              <div className="flex gap-2">
                <Link href="/orders" className="btn-primary text-xs">
                  {locale === "ar" ? "إضافة طلبية" : "Nouvelle commande"}
                </Link>
                <Link href="/expenses" className="btn-secondary text-xs">
                  {locale === "ar" ? "إضافة مصروف" : "Nouvelle dépense"}
                </Link>
              </div>
            </div>
          )}

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
            <div className="card p-5 lg:col-span-2">
              <h2 className="font-bold text-slate-900 mb-4">
                {locale === "ar"
                  ? "تطور رقم الأعمال وصافي الربح"
                  : "Évolution CA & Bénéfice Net"}
              </h2>
              <div className="h-64 w-full" dir="ltr">
                {data.monthlySeries.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">
                    {t.common.noData}
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.monthlySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#15803D"
                        fill="#DCFCE7"
                        strokeWidth={2}
                        name={locale === "ar" ? "رقم الأعمال" : "CA"}
                      />
                      <Area
                        type="monotone"
                        dataKey="netProfit"
                        stroke="#0B7EC8"
                        fill="#E8F4FC"
                        strokeWidth={2}
                        name={locale === "ar" ? "صافي الربح" : "Net"}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="card p-5">
              <h2 className="font-bold text-slate-900 mb-4">
                {locale === "ar"
                  ? "توزيع الإيرادات والمصاريف"
                  : "Répartition Revenus / Charges"}
              </h2>
              <div className="h-64 w-full" dir="ltr">
                {s.revenue === 0 && s.totalExpenses === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">
                    {t.common.noData}
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                      >
                        {pieData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Orders Status Bar Chart + Recent Orders */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card p-5">
              <h2 className="font-bold text-slate-900 mb-4">
                {locale === "ar" ? "توزيع حالات الطلبيات" : "Statuts des commandes"}
              </h2>
              <div className="h-56 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={orderStatusData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-slate-900">
                  {locale === "ar" ? "أحدث الطلبيات" : "Dernières commandes"}
                </h2>
                <Link href="/orders" className="text-xs font-semibold text-brand-blue hover:underline">
                  {locale === "ar" ? "عرض الكل" : "Voir tout"}
                </Link>
              </div>
              {data.recentOrders.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  {t.common.noData}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.recentOrders.map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-800">
                          {o.orderNumber} — {o.customerName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {o.wilaya} • {o.source}
                        </p>
                      </div>
                      <div className="text-end">
                        <p className="text-sm font-bold text-slate-900">
                          {formatCurrency(o.salePrice, locale)}
                        </p>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                          <Clock className="w-3 h-3" /> {o.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}

function MetricCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  tone: "blue" | "green" | "red" | "slate";
}) {
  const toneCls = {
    blue: "bg-brand-blue-light text-brand-blue",
    green: "bg-brand-green-light text-brand-green",
    red: "bg-brand-red-light text-brand-red",
    slate: "bg-slate-100 text-slate-600",
  }[tone];

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold text-slate-500 leading-tight">
          {label}
        </span>
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${toneCls}`}>
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>
      <div className="text-base md:text-lg font-extrabold text-slate-900 truncate">
        {value}
      </div>
    </div>
  );
}
