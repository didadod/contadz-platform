"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatCurrency, formatPercent } from "@/lib/utils";
import type { Product, Supplier } from "@/lib/types";

export default function InventoryPage() {
  const { locale, t } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [showProdForm, setShowProdForm] = useState(false);
  const [showSupForm, setShowSupForm] = useState(false);

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("عام");
  const [purchasePrice, setPurchasePrice] = useState(0);
  const [salePrice, setSalePrice] = useState(0);
  const [stockQty, setStockQty] = useState(0);
  const [minStockAlert, setMinStockAlert] = useState(5);
  const [supplierId, setSupplierId] = useState("");

  const [supName, setSupName] = useState("");
  const [supPhone, setSupPhone] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/products", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setProducts(d.products || []);
      setSuppliers(d.suppliers || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        sku: sku || undefined,
        category,
        purchasePrice: Number(purchasePrice),
        salePrice: Number(salePrice),
        stockQty: Number(stockQty),
        minStockAlert: Number(minStockAlert),
        supplierId: supplierId || null,
      }),
    });
    if (res.ok) {
      setName("");
      setSku("");
      setPurchasePrice(0);
      setSalePrice(0);
      setStockQty(0);
      setShowProdForm(false);
      await load();
    }
  };

  const addSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: supName, phone: supPhone }),
    });
    if (res.ok) {
      setSupName("");
      setSupPhone("");
      setShowSupForm(false);
      await load();
    }
  };

  const delProduct = async (id: string) => {
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    await load();
  };

  const lowCount = products.filter((p) => p.stockQty <= p.minStockAlert).length;

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.inventory}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {products.length} منتج • {suppliers.length} مورد{" "}
            {lowCount > 0 && (
              <span className="text-brand-red font-bold">
                • {lowCount} تنبيه مخزون منخفض
              </span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowSupForm((v) => !v)} className="btn-secondary text-xs">
            <Plus className="w-4 h-4" />
            مورد جديد
          </button>
          <button onClick={() => setShowProdForm((v) => !v)} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            منتج جديد
          </button>
        </div>
      </div>

      {showSupForm && (
        <form onSubmit={addSupplier} className="card p-4 mb-5 flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="label-text">اسم المورد *</label>
            <input required value={supName} onChange={(e) => setSupName(e.target.value)} className="input-field" />
          </div>
          <div className="w-48">
            <label className="label-text">الهاتف</label>
            <input value={supPhone} onChange={(e) => setSupPhone(e.target.value)} className="input-field" />
          </div>
          <button type="submit" className="btn-success">حفظ المورد</button>
        </form>
      )}

      {showProdForm && (
        <form onSubmit={addProduct} className="card p-5 mb-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="label-text">اسم المنتج *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-text">SKU</label>
              <input value={sku} onChange={(e) => setSku(e.target.value)} className="input-field" placeholder="تلقائي" />
            </div>
            <div>
              <label className="label-text">التصنيف</label>
              <input value={category} onChange={(e) => setCategory(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-text">المورد</label>
              <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="input-field">
                <option value="">— بدون مورد —</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">سعر الشراء (دج) *</label>
              <input type="number" min={0} step="0.01" required value={purchasePrice} onChange={(e) => setPurchasePrice(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">سعر البيع (دج) *</label>
              <input type="number" min={0} step="0.01" required value={salePrice} onChange={(e) => setSalePrice(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">الكمية المتوفرة</label>
              <input type="number" min={0} value={stockQty} onChange={(e) => setStockQty(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">حد تنبيه المخزون</label>
              <input type="number" min={0} value={minStockAlert} onChange={(e) => setMinStockAlert(Number(e.target.value))} className="input-field" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowProdForm(false)} className="btn-secondary">إلغاء</button>
            <button type="submit" className="btn-success">حفظ المنتج</button>
          </div>
        </form>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
              <tr>
                <th className="p-3 text-start">المنتج</th>
                <th className="p-3 text-start">سعر الشراء</th>
                <th className="p-3 text-start">سعر البيع</th>
                <th className="p-3 text-start">هامش الربح</th>
                <th className="p-3 text-start">الكمية</th>
                <th className="p-3 text-start">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.length === 0 ? (
                <tr><td colSpan={6} className="p-10 text-center text-slate-400">{t.common.noData}</td></tr>
              ) : (
                products.map((p) => {
                  const unitProfit = p.salePrice - p.purchasePrice;
                  const margin = p.salePrice > 0 ? (unitProfit / p.salePrice) * 100 : 0;
                  const isLow = p.stockQty <= p.minStockAlert;
                  return (
                    <tr key={p.id}>
                      <td className="p-3">
                        <div className="font-bold text-slate-800">{p.name}</div>
                        <div className="text-xs text-slate-400">{p.sku} • {p.category}</div>
                      </td>
                      <td className="p-3">{formatCurrency(p.purchasePrice, locale)}</td>
                      <td className="p-3 font-bold text-brand-blue">{formatCurrency(p.salePrice, locale)}</td>
                      <td className={`p-3 font-bold ${unitProfit >= 0 ? "text-brand-green" : "text-brand-red"}`}>
                        {formatCurrency(unitProfit, locale)} ({formatPercent(margin)})
                      </td>
                      <td className="p-3">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${isLow ? "bg-red-100 text-brand-red" : "bg-green-100 text-brand-green"}`}>
                          {isLow && <AlertTriangle className="w-3 h-3" />}
                          {p.stockQty}
                        </span>
                      </td>
                      <td className="p-3">
                        <button onClick={() => delProduct(p.id)} className="p-1.5 rounded-lg text-brand-red hover:bg-brand-red-light">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
