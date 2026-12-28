"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  Check,
  Globe,
  Package,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Truck,
} from "lucide-react";
import { ContaDZLogo } from "@/components/ContaDZLogo";
import { useApp } from "@/components/AppProvider";
import { DEFAULT_PLANS } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import type { Locale, Plan } from "@/lib/types";

export default function LandingPage() {
  const { locale, setLocale, user } = useApp();
  const [plans, setPlans] = useState<Plan[]>(DEFAULT_PLANS);

  useEffect(() => {
    fetch("/api/plans")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.plans?.length) setPlans(data.plans);
      })
      .catch(() => {});
  }, []);

  const isAr = locale === "ar";
  const isFr = locale === "fr";

  const features = [
    {
      icon: BarChart3,
      color: "bg-blue-50 text-brand-blue",
      title: isAr ? "لوحة قيادة مالية ذكية" : isFr ? "Tableau de bord financier" : "Smart Financial Dashboard",
      desc: isAr
        ? "تتبع رقم الأعمال، صافي الربح الحقيقي، المصاريف، والمستحقات لدى شركات التوصيل لحظياً."
        : isFr
        ? "Suivez chiffre d'affaires, bénéfice net réel, dépenses et créances transporteurs en temps réel."
        : "Track revenue, true net profit, expenses, and pending carrier settlements in real time.",
    },
    {
      icon: Receipt,
      color: "bg-red-50 text-brand-red",
      title: isAr ? "إدارة المصاريف والمرتجعات" : isFr ? "Dépenses & retours" : "Expenses & Returns",
      desc: isAr
        ? "سجّل الإشهار، التغليف، التوصيل، وأرفق الفواتير مع تحليل دقيق لخسائر المرتجعات حسب الولاية."
        : isFr
        ? "Enregistrez pub, emballage, livraison et analysez les pertes liées aux retours par wilaya."
        : "Record ad spend, packaging, delivery fees, invoices, and analyze return losses by wilaya.",
    },
    {
      icon: BookOpen,
      color: "bg-green-50 text-brand-green",
      title: isAr ? "النظام المحاسبي الجزائري SCF" : isFr ? "Comptabilité algérienne SCF" : "Algerian SCF Accounting",
      desc: isAr
        ? "توليد تلقائي للقيود المحاسبية المتوازنة، دفتر اليومية، دفتر الأستاذ وحساب النتائج."
        : isFr
        ? "Génération automatique des écritures équilibrées, journal, grand livre et compte de résultat."
        : "Automatic balanced double-entry journal, general ledger, and income statement.",
    },
    {
      icon: Truck,
      color: "bg-sky-50 text-sky-600",
      title: isAr ? "مقارنة شركات التوصيل" : isFr ? "Comparateur transporteurs" : "Carrier Comparison",
      desc: isAr
        ? "قارن نسب التسليم والمرتجعات ومدة تحويل الأموال والأموال غير المحولة لكل شركة توصيل."
        : isFr
        ? "Comparez taux de livraison, retours, délais et montants non transférés par transporteur."
        : "Compare delivery rates, return rates, payout times, and pending COD cash across carriers.",
    },
    {
      icon: Sparkles,
      color: "bg-emerald-50 text-emerald-700",
      title: isAr ? "ذكاء اصطناعي ContaDZ AI" : isFr ? "Assistant ContaDZ AI" : "ContaDZ AI Analyst",
      desc: isAr
        ? "اسأل بالعربية أو الفرنسية عن أرباحك، أفضل منتج، خسائر المرتجعات ومحاكاة ميزانية الإشهار."
        : isFr
        ? "Posez vos questions en arabe ou français sur vos profits, retours et simulations pub."
        : "Ask in Arabic, French, or English about profit, top products, returns, and simulations.",
    },
    {
      icon: Smartphone,
      color: "bg-slate-100 text-slate-700",
      title: isAr ? "تجربة مثالية على الجوال والحاسوب" : isFr ? "Mobile & bureau" : "Mobile & Desktop Ready",
      desc: isAr
        ? "دعم كامل للغة العربية (RTL) والفرنسية والإنجليزية مع عزل أمني كامل لبيانات كل متجر."
        : isFr
        ? "Support complet Arabe (RTL), Français et Anglais avec isolation stricte des données."
        : "Full Arabic (RTL), French, and English support with strict multi-tenant data isolation.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f4f7fb] flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
          <ContaDZLogo showTagline size="sm" />
          <div className="flex items-center gap-2 md:gap-3">
            <div className="hidden sm:flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
              <Globe className="w-3.5 h-3.5 text-slate-500 mx-1" />
              {(["ar", "fr", "en"] as Locale[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLocale(l)}
                  className={`px-2 py-0.5 text-xs font-bold rounded-md transition ${
                    locale === l
                      ? "bg-white text-brand-blue shadow-sm"
                      : "text-slate-600"
                  }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
            {user ? (
              <Link href="/dashboard" className="btn-primary text-xs md:text-sm py-2">
                {isAr ? "الدخول إلى المنصة" : isFr ? "Accéder au tableau" : "Open Dashboard"}
              </Link>
            ) : (
              <>
                <Link href="/login" className="btn-secondary text-xs md:text-sm py-2">
                  {isAr ? "دخول" : isFr ? "Connexion" : "Sign In"}
                </Link>
                <Link href="/register" className="btn-primary text-xs md:text-sm py-2">
                  {isAr ? "ابدأ مجاناً" : isFr ? "Essai gratuit" : "Start Free"}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section (inspired by attached landing page wireframe) */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 pt-8 md:pt-12 pb-12 w-full">
        <div className="rounded-3xl bg-gradient-to-br from-[#0B7EC8] via-[#0B7EC8] to-[#0F3D25] text-white px-6 py-12 md:px-14 md:py-16 shadow-elevated text-center relative overflow-hidden">
          <div className="max-w-3xl mx-auto relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/15 text-xs font-semibold mb-5">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isAr
                ? "متوافق مع النظام المحاسبي المالي الجزائري SCF"
                : isFr
                ? "Conforme au Système Comptable Financier algérien (SCF)"
                : "Compliant with Algerian SCF Accounting System"}
            </span>
            <h1 className="text-3xl md:text-5xl font-extrabold leading-tight mb-5">
              {isAr
                ? "أدر محاسبة متجرك الإلكتروني في الجزائر بذكاء ودقة"
                : isFr
                ? "Pilotez la comptabilité de votre e-commerce en Algérie"
                : "Smart accounting for your Algerian e-commerce business"}
            </h1>
            <p className="text-blue-50 text-base md:text-lg leading-relaxed mb-8">
              {isAr
                ? "اعرف صافي ربحك الحقيقي بعد خصم تكلفة البضاعة، الإشهار، التوصيل، العمولات وخسائر المرتجعات. تتبع مستحقاتك لدى شركات التوصيل مع مساعد ذكاء اصطناعي مبني على أرقامك الفعلية."
                : isFr
                ? "Connaissez votre vrai bénéfice net après achat, pub, livraison, commissions et retours. Suivez vos créances transporteurs avec ContaDZ AI."
                : "Know your true net profit after COGS, ads, delivery, commissions, and return losses. Track carrier cash with real data-grounded AI."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center justify-center rounded-xl bg-white px-7 py-3.5 text-sm md:text-base font-bold text-brand-blue shadow-lg hover:bg-blue-50 transition"
              >
                {isAr
                  ? "ابدأ تجربتك المجانية (14 يوماً)"
                  : isFr
                  ? "Essai gratuit 14 jours"
                  : "Start 14-Day Free Trial"}
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-xl border border-white/40 bg-white/10 px-6 py-3.5 text-sm md:text-base font-semibold text-white hover:bg-white/20 transition"
              >
                {isAr ? "تسجيل الدخول" : isFr ? "Se connecter" : "Sign In"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6 Core Features (2x3 Grid matching attached wireframe) */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 py-10 w-full">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900">
            {isAr ? "الميزات الرئيسية" : isFr ? "Fonctionnalités clés" : "Core Features"}
          </h2>
          <p className="text-slate-600 mt-2 text-sm md:text-base">
            {isAr
              ? "كل ما يحتاجه التاجر الإلكتروني والمحاسب في منصة واحدة متكاملة"
              : isFr
              ? "Tout ce qu'il faut aux e-commerçants et comptables dans une seule plateforme"
              : "Everything e-commerce merchants and accountants need in one platform"}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <div key={i} className="card p-6 hover:shadow-elevated transition">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 ${f.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">{f.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pricing Section (faithful to attached IMG-20261228-WA0009.jpg) */}
      <section id="pricing" className="max-w-7xl mx-auto px-4 md:px-8 py-14 w-full">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900">
            {isAr ? "باقات الاشتراك" : isFr ? "Nos Formules" : "Subscription Plans"}
          </h2>
          <p className="text-slate-600 mt-2 text-sm md:text-base">
            {isAr
              ? "اختر الباقة المناسبة لنشاطك، تشمل فترة تجريبية مجانية لمدة 14 يوماً"
              : isFr
              ? "Choisissez la formule adaptée à votre boutique — essai gratuit 14 jours"
              : "Choose the plan that fits your store — includes a 14-day free trial"}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {plans.map((plan) => {
            const isPro = plan.tier === "PROFESSIONAL" || plan.isPopular;
            const name = isAr ? plan.nameAr : isFr ? plan.nameFr : plan.nameEn;
            const feats = isAr ? plan.featuresAr : isFr ? plan.featuresFr : plan.featuresEn;
            return (
              <div
                key={plan.id}
                className={`card overflow-hidden flex flex-col relative ${
                  isPro ? "ring-2 ring-brand-green-dark shadow-elevated md:-translate-y-1" : ""
                }`}
              >
                <div
                  className={`px-6 py-6 text-white text-center relative ${
                    isPro ? "bg-[#0F3D25]" : "bg-[#0B7EC8]"
                  }`}
                >
                  {isPro && (
                    <span className="absolute top-3 end-3 bg-brand-red text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                      {isAr ? "الأكثر شعبية" : isFr ? "Populaire" : "Most Popular"}
                    </span>
                  )}
                  <h3 className="text-lg font-bold mb-2">{name}</h3>
                  <div className="text-3xl font-extrabold">
                    {formatCurrency(plan.priceDzd, locale)}
                  </div>
                  <p className="text-xs opacity-85 mt-1">
                    {isAr ? "شهرياً" : isFr ? "par mois" : "per month"}
                  </p>
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <ul className="space-y-3 flex-1 mb-6">
                    {feats.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                        <Check className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={`/register?plan=${plan.tier}`}
                    className={
                      isPro ? "btn-success w-full py-3" : "btn-primary w-full py-3"
                    }
                  >
                    {isAr
                      ? `ابدأ مجاناً (${plan.trialDays} يوماً)`
                      : isFr
                      ? `Essayer ${plan.trialDays}j gratuit`
                      : `Start ${plan.trialDays}-Day Free Trial`}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-white border-t border-slate-200 py-8 px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <ContaDZLogo showTagline size="sm" />
          <p className="text-xs text-slate-500 text-center">
            © {new Date().getFullYear()} ContaDZ —{" "}
            {isAr
              ? "منصة المحاسبة الذكية للتجارة الإلكترونية في الجزائر."
              : "Smart Accounting Platform for Algerian E-Commerce."}
          </p>
        </div>
      </footer>
    </div>
  );
}
