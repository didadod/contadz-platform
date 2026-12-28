"use client";

import React, { useEffect, useRef, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import type { AiChatMessage } from "@/lib/types";

const QUICK_PROMPTS = [
  "كم ربحت هذا الشهر؟",
  "ما المنتج الأكثر ربحية؟",
  "كم خسرت بسبب المرتجعات؟",
  "ما شركة التوصيل الأفضل؟",
  "كم تبلغ مستحقاتي غير المحولة؟",
  "محاكاة زيادة ميزانية الإشهار بنسبة 15%",
  "Combien j'ai gagné ce mois ?",
];

export default function AiPage() {
  const { t } = useApp();
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/ai", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.messages) setMessages(d.messages);
      });
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setInput("");
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      if (res.ok) {
        const d = await res.json();
        setMessages((prev) => [...prev, d.userMsg, d.assistantMsg]);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <AppShell>
      <div className="mb-4">
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-brand-blue" />
          {t.nav.ai}
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          جميع الإجابات والتحليلات مبنية حصرياً على بيانات متجرك الفعلية بالعربية أو الفرنسية.
        </p>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2 mb-4">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            onClick={() => void sendMessage(qp)}
            disabled={sending}
            className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-brand-blue hover:text-brand-blue transition"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Chat Container */}
      <div className="card flex flex-col h-[520px] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 p-6">
              <Sparkles className="w-10 h-10 text-brand-blue/40 mb-3" />
              <p className="font-semibold text-slate-600">
                مرحباً بك في مساعد ContaDZ AI
              </p>
              <p className="text-xs mt-1 max-w-md">
                اطرح أي سؤال حول أرباحك الحقيقية، المصاريف، المرتجعات، أفضل شركة توصيل، أو محاكاة التخفيضات والإشهار.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line leading-relaxed ${
                    m.role === "user"
                      ? "bg-brand-blue text-white"
                      : "bg-white border border-slate-200 text-slate-800 shadow-sm"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="p-3 bg-white border-t border-slate-200 flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="اكتب سؤالك بالعربية أو الفرنسية..."
            className="input-field flex-1"
            disabled={sending}
          />
          <button type="submit" disabled={sending || !input.trim()} className="btn-primary">
            <Send className="w-4 h-4" />
            <span>{sending ? "..." : "إرسال"}</span>
          </button>
        </form>
      </div>
    </AppShell>
  );
}
