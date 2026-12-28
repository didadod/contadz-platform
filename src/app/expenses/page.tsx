"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Paperclip, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Expense, ExpenseCategory, PaymentMethod } from "@/lib/types";

const CATEGORIES: Array<{ value: ExpenseCategory; label: string }> = [
  { value: "ADS", label: "إشهار وتسويق" },
  { value: "PACKAGING", label: "تغليف ومواد" },
  { value: "DELIVERY", label: "توصيل ونقل" },
  { value: "SALARIES", label: "أجور ورواتب" },
  { value: "RENT", label: "إيجار" },
  { value: "SOFTWARE", label: "اشتراكات وبرامج" },
  { value: "TAXES", label: "ضرائب ورسوم" },
  { value: "SUPPLIES", label: "لوازم مكتبية" },
  { value: "RETURNS_LOSS", label: "خسائر مرتجعات" },
  { value: "OTHER", label: "أخرى" },
];

export default function ExpensesPage() {
  const { locale, t } = useApp();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("ADS");
  const [amount, setAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [vendor, setVendor] = useState("");
  const [notes, setNotes] = useState("");
  const [attachmentName, setAttachmentName] = useState<string | undefined>();
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string | undefined>();

  const load = useCallback(async () => {
    const res = await fetch("/api/expenses", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setExpenses(d.expenses || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_800_000) {
      alert("الحد الأقصى لحجم الفاتورة المرفقة هو 1.8 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachmentName(file.name);
      setAttachmentDataUrl(String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        category,
        amount: Number(amount),
        paymentMethod,
        vendor,
        notes,
        attachmentName,
        attachmentDataUrl,
      }),
    });
    if (res.ok) {
      setTitle("");
      setAmount(0);
      setVendor("");
      setNotes("");
      setAttachmentName(undefined);
      setAttachmentDataUrl(undefined);
      setShowForm(false);
      await load();
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    await load();
  };

  const total = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.expenses}</h1>
          <p className="text-sm text-brand-red font-bold mt-0.5">
            {t.common.total}: {formatCurrency(total, locale)}
          </p>
        </div>
        <button onClick={() => setShowForm((v) => !v)} className="btn-primary text-xs">
          <Plus className="w-4 h-4" />
          تسجيل مصروف
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="card p-5 mb-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="label-text">عنوان المصروف *</label>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" placeholder="مثال: حملة إعلانية فيسبوك" />
            </div>
            <div>
              <label className="label-text">التصنيف</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} className="input-field">
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">المبلغ (دج) *</label>
              <input type="number" min={1} step="0.01" required value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="input-field" />
            </div>
            <div>
              <label className="label-text">طريقة الدفع</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className="input-field">
                <option value="CASH">نقداً</option>
                <option value="BANK_TRANSFER">تحويل بنكي</option>
                <option value="BARIDIMOB">بريدي موب</option>
                <option value="CIB">CIB</option>
                <option value="EDAHABIA">الذهبية</option>
              </select>
            </div>
            <div>
              <label className="label-text">المورد / الجهة</label>
              <input value={vendor} onChange={(e) => setVendor(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-text">إرفاق فاتورة / وثيقة (صورة أو PDF)</label>
              <input type="file" accept="image/*,.pdf" onChange={handleFile} className="input-field py-2 text-xs" />
            </div>
          </div>
          <div>
            <label className="label-text">ملاحظات</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field" />
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">إلغاء</button>
            <button type="submit" className="btn-success">حفظ المصروف</button>
          </div>
        </form>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
              <tr>
                <th className="p-3 text-start">العنوان</th>
                <th className="p-3 text-start">التصنيف</th>
                <th className="p-3 text-start">التاريخ</th>
                <th className="p-3 text-start">المبلغ</th>
                <th className="p-3 text-start">المرفق</th>
                <th className="p-3 text-start">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expenses.length === 0 ? (
                <tr><td colSpan={6} className="p-10 text-center text-slate-400">{t.common.noData}</td></tr>
              ) : (
                expenses.map((ex) => (
                  <tr key={ex.id}>
                    <td className="p-3 font-semibold text-slate-800">
                      {ex.title}
                      {ex.vendor && <div className="text-xs text-slate-400">{ex.vendor}</div>}
                    </td>
                    <td className="p-3 text-xs font-semibold">
                      {CATEGORIES.find((c) => c.value === ex.category)?.label || ex.category}
                    </td>
                    <td className="p-3 text-xs text-slate-500">{formatDate(ex.expenseDate, locale)}</td>
                    <td className="p-3 font-bold text-brand-red">{formatCurrency(ex.amount, locale)}</td>
                    <td className="p-3">
                      {ex.attachmentDataUrl ? (
                        <a
                          href={ex.attachmentDataUrl}
                          download={ex.attachmentName || "invoice"}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue hover:underline"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          {ex.attachmentName || "فاتورة"}
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="p-3">
                      <button
                        onClick={() => handleDelete(ex.id)}
                        className="p-1.5 rounded-lg text-brand-red hover:bg-brand-red-light"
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
