"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  Download,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { ALGERIAN_WILAYAS, ORDER_SOURCES, RETURN_REASONS } from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { DeliveryCompany, Order, OrderStatus, PaymentMethod } from "@/lib/types";

const STATUS_BADGE: Record<OrderStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-blue-100 text-blue-800",
  SHIPPED: "bg-sky-100 text-sky-800",
  DELIVERED: "bg-green-100 text-green-800",
  CANCELLED: "bg-slate-200 text-slate-700",
  RETURNED: "bg-red-100 text-red-800",
};

export default function OrdersPage() {
  const { locale, t } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [carriers, setCarriers] = useState<DeliveryCompany[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Form state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [wilaya, setWilaya] = useState("16 - الجزائر");
  const [commune, setCommune] = useState("");
  const [productName, setProductName] = useState("");
  const [qty, setQty] = useState(1);
  const [salePrice, setSalePrice] = useState(0);
  const [purchaseCost, setPurchaseCost] = useState(0);
  const [deliveryCompanyId, setDeliveryCompanyId] = useState("");
  const [deliveryFee, setDeliveryFee] = useState(600);
  const [packagingCost, setPackagingCost] = useState(100);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [status, setStatus] = useState<OrderStatus>("PENDING");
  const [source, setSource] = useState("Facebook");
  const [returnReason, setReturnReason] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (query.trim()) qs.set("q", query.trim());
      const [oRes, cRes] = await Promise.all([
        fetch(`/api/orders?${qs.toString()}`, { cache: "no-store" }),
        fetch("/api/delivery", { cache: "no-store" }),
      ]);
      if (oRes.ok) {
        const d = await oRes.json();
        setOrders(d.orders || []);
      }
      if (cRes.ok) {
        const d = await cRes.json();
        setCarriers(d.companies || []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, query]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName,
        customerPhone,
        wilaya,
        commune,
        items: [
          {
            name: productName || "منتج",
            qty: Number(qty) || 1,
            unitSalePrice: (Number(salePrice) || 0) / Math.max(1, Number(qty) || 1),
            unitPurchaseCost: (Number(purchaseCost) || 0) / Math.max(1, Number(qty) || 1),
          },
        ],
        salePrice: Number(salePrice) || 0,
        purchaseCost: Number(purchaseCost) || 0,
        deliveryCompanyId: deliveryCompanyId || null,
        deliveryFee: Number(deliveryFee) || 0,
        packagingCost: Number(packagingCost) || 0,
        paymentMethod,
        status,
        source,
        returnReason: status === "RETURNED" ? returnReason : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "تعذر إنشاء الطلبية.");
      return;
    }
    setShowForm(false);
    setCustomerName("");
    setCustomerPhone("");
    setCommune("");
    setProductName("");
    setQty(1);
    setSalePrice(0);
    setPurchaseCost(0);
    setReturnReason("");
    setMsg("تم تسجيل الطلبية وتحديث القيود المحاسبية بنجاح.");
    await loadOrders();
  };

  const updateOrder = async (id: string, patch: Record<string, unknown>) => {
    await fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    await loadOrders();
  };

  const deleteOrder = async (id: string) => {
    if (!window.confirm(locale === "ar" ? "هل تريد حذف هذه الطلبية؟" : "Delete order?")) return;
    await fetch(`/api/orders/${id}`, { method: "DELETE" });
    await loadOrders();
  };

  const exportExcel = () => {
    const rows = orders.map((o) => ({
      "رقم الطلب": o.orderNumber,
      "التاريخ": o.orderDate.slice(0, 10),
      "العميل": o.customerName,
      "الهاتف": o.customerPhone,
      "الولاية": o.wilaya,
      "البلدية": o.commune,
      "سعر البيع": o.salePrice,
      "تكلفة الشراء": o.purchaseCost,
      "التوصيل": o.deliveryFee,
      "العمولة": o.commissionFee,
      "الحالة": o.status,
      "المصدر": o.source,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Orders");
    XLSX.writeFile(wb, "contadz-orders.xlsx");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws);
    const res = await fetch("/api/orders/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows }),
    });
    const data = await res.json();
    setMsg(
      res.ok
        ? `تم استيراد ${data.imported} طلبية بنجاح.`
        : data.error || "فشل الاستيراد."
    );
    if (fileRef.current) fileRef.current.value = "";
    await loadOrders();
  };

  return (
    <AppShell>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.orders}</h1>
          <p className="text-sm text-slate-500">
            {orders.length} {locale === "ar" ? "طلبية مسجلة" : "commandes"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button onClick={() => setShowForm((v) => !v)} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            {locale === "ar" ? "طلبية جديدة" : "Nouvelle"}
          </button>
          <button onClick={() => fileRef.current?.click()} className="btn-secondary text-xs">
            <Upload className="w-4 h-4" />
            {t.common.importExcel}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={handleImportFile}
          />
          <button onClick={exportExcel} className="btn-secondary text-xs">
            <Download className="w-4 h-4" />
            Excel
          </button>
          <a href="/api/orders?format=csv" className="btn-secondary text-xs">
            CSV
          </a>
          <button onClick={() => window.print()} className="btn-secondary text-xs">
            <Printer className="w-4 h-4" />
            PDF
          </button>
        </div>
      </div>

      {msg && (
        <div className="mb-4 p-3 rounded-xl bg-brand-blue-light text-brand-blue text-sm font-medium">
          {msg}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="card p-5 mb-6 space-y-4 no-print">
          <h2 className="font-bold text-slate-900">
            {locale === "ar" ? "إضافة طلبية جديدة" : "Ajouter une commande"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="label-text">العميل *</label>
              <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-text">الهاتف *</label>
              <input required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="input-field" placeholder="0550..." />
            </div>
            <div>
              <label className="label-text">الولاية</label>
              <select value={wilaya} onChange={(e) => setWilaya(e.target.value)} className="input-field">
                {ALGERIAN_WILAYAS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">البلدية</label>
              <input value={commune} onChange={(e) => setCommune(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-text">المنتج *</label>
              <input required value={productName} onChange={(e) => setProductName(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-text">الكمية</label>
              <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">سعر البيع الإجمالي (دج) *</label>
              <input type="number" min={0} step="0.01" required value={salePrice} onChange={(e) => setSalePrice(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">تكلفة الشراء الإجمالية (دج) *</label>
              <input type="number" min={0} step="0.01" required value={purchaseCost} onChange={(e) => setPurchaseCost(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">شركة التوصيل</label>
              <select value={deliveryCompanyId} onChange={(e) => {
                setDeliveryCompanyId(e.target.value);
                const c = carriers.find((x) => x.id === e.target.value);
                if (c) setDeliveryFee(c.defaultFee);
              }} className="input-field">
                <option value="">— اختر —</option>
                {carriers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">مصاريف التوصيل (دج)</label>
              <input type="number" min={0} value={deliveryFee} onChange={(e) => setDeliveryFee(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">مصاريف التغليف (دج)</label>
              <input type="number" min={0} value={packagingCost} onChange={(e) => setPackagingCost(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">طريقة الدفع</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className="input-field">
                <option value="COD">الدفع عند الاستلام (COD)</option>
                <option value="BARIDIMOB">بريدي موب</option>
                <option value="CIB">CIB</option>
                <option value="EDAHABIA">الذهبية</option>
                <option value="BANK_TRANSFER">تحويل بنكي</option>
                <option value="CASH">نقداً</option>
              </select>
            </div>
            <div>
              <label className="label-text">حالة الطلب</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)} className="input-field">
                <option value="PENDING">قيد الانتظار</option>
                <option value="CONFIRMED">مؤكدة</option>
                <option value="SHIPPED">تم الشحن</option>
                <option value="DELIVERED">مسلمة</option>
                <option value="RETURNED">مرتجعة</option>
                <option value="CANCELLED">ملغاة</option>
              </select>
            </div>
            <div>
              <label className="label-text">مصدر الطلب</label>
              <select value={source} onChange={(e) => setSource(e.target.value)} className="input-field">
                {ORDER_SOURCES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            {status === "RETURNED" && (
              <div className="sm:col-span-2">
                <label className="label-text">سبب الإرجاع</label>
                <select value={returnReason} onChange={(e) => setReturnReason(e.target.value)} className="input-field">
                  <option value="">— اختر السبب —</option>
                  {RETURN_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
              {t.common.cancel}
            </button>
            <button type="submit" className="btn-success">
              {t.common.save}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="card p-4 mb-4 flex flex-col sm:flex-row gap-3 no-print">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.common.search}
            className="input-field ps-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field sm:w-48"
        >
          <option value="ALL">جميع الحالات</option>
          <option value="PENDING">PENDING</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="SHIPPED">SHIPPED</option>
          <option value="DELIVERED">DELIVERED</option>
          <option value="RETURNED">RETURNED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
              <tr>
                <th className="p-3 text-start">رقم الطلب</th>
                <th className="p-3 text-start">العميل والولاية</th>
                <th className="p-3 text-start">المنتجات</th>
                <th className="p-3 text-start">سعر البيع</th>
                <th className="p-3 text-start">التوصيل</th>
                <th className="p-3 text-start">الحالة</th>
                <th className="p-3 text-start">تحويل المال</th>
                <th className="p-3 text-start no-print">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    {t.common.loading}
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-400">
                    {t.common.noData}
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="p-3 font-bold text-slate-900 whitespace-nowrap">
                      {o.orderNumber}
                      <div className="text-[11px] font-normal text-slate-400">
                        {formatDate(o.orderDate, locale)}
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-800">{o.customerName}</div>
                      <div className="text-xs text-slate-500">
                        {o.customerPhone} • {o.wilaya}
                      </div>
                    </td>
                    <td className="p-3 text-xs text-slate-600">
                      {o.items?.map((i) => `${i.name} ×${i.qty}`).join(", ")}
                    </td>
                    <td className="p-3 font-bold text-brand-green whitespace-nowrap">
                      {formatCurrency(o.salePrice, locale)}
                    </td>
                    <td className="p-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatCurrency(o.deliveryFee, locale)}
                      {o.deliveryCompanyName && (
                        <div className="text-[10px] text-slate-400">{o.deliveryCompanyName}</div>
                      )}
                    </td>
                    <td className="p-3">
                      <select
                        value={o.status}
                        onChange={(e) =>
                          updateOrder(o.id, { status: e.target.value as OrderStatus })
                        }
                        className={`text-[11px] font-bold rounded-full px-2.5 py-1 border-0 outline-none ${STATUS_BADGE[o.status]}`}
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="CONFIRMED">CONFIRMED</option>
                        <option value="SHIPPED">SHIPPED</option>
                        <option value="DELIVERED">DELIVERED</option>
                        <option value="RETURNED">RETURNED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                    </td>
                    <td className="p-3">
                      {o.status === "DELIVERED" ? (
                        <button
                          onClick={() =>
                            updateOrder(o.id, { cashTransferred: !o.cashTransferred })
                          }
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full ${
                            o.cashTransferred
                              ? "bg-green-100 text-green-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {o.cashTransferred ? "محوّل" : "لدى التوصيل"}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="p-3 no-print">
                      <button
                        onClick={() => deleteOrder(o.id)}
                        className="p-1.5 rounded-lg text-brand-red hover:bg-brand-red-light"
                        aria-label="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
