"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingBag,
  BookOpen,
  Receipt,
  Package,
  Truck,
  RotateCcw,
  Sparkles,
  BarChart3,
  CreditCard,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Globe,
} from "lucide-react";
import { ContaDZLogo } from "./ContaDZLogo";
import { useApp } from "./AppProvider";
import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/types";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loadingUser, locale, setLocale, t, logout } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loadingUser && !user) {
      router.replace("/login");
    }
  }, [loadingUser, user, router]);

  if (loadingUser || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#f4f7fb]">
        <ContaDZLogo showTagline size="lg" />
        <p className="text-sm text-slate-500">{t.common.loading}</p>
      </div>
    );
  }

  const navItems = [
    { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/orders", label: t.nav.orders, icon: ShoppingBag },
    { href: "/accounting", label: t.nav.accounting, icon: BookOpen },
    { href: "/expenses", label: t.nav.expenses, icon: Receipt },
    { href: "/inventory", label: t.nav.inventory, icon: Package },
    { href: "/delivery", label: t.nav.delivery, icon: Truck },
    { href: "/returns", label: t.nav.returns, icon: RotateCcw },
    { href: "/ai", label: t.nav.ai, icon: Sparkles },
    { href: "/reports", label: t.nav.reports, icon: BarChart3 },
    { href: "/billing", label: t.nav.billing, icon: CreditCard },
    ...(user.role === "ADMIN"
      ? [{ href: "/admin", label: t.nav.admin, icon: ShieldCheck }]
      : []),
  ];

  const mobileTabs = [
    { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/orders", label: t.nav.orders, icon: ShoppingBag },
    { href: "/accounting", label: "SCF", icon: BookOpen },
    { href: "/ai", label: "AI", icon: Sparkles },
    { href: "/reports", label: t.nav.reports, icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen flex bg-[#f4f7fb]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-e border-slate-200 no-print z-30">
        <div className="px-5 py-4 border-b border-slate-100">
          <Link href="/dashboard">
            <ContaDZLogo showTagline size="sm" />
          </Link>
        </div>

        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
          <p className="text-xs text-slate-500 truncate">{user.tenantName}</p>
          <div className="flex items-center justify-between mt-1">
            <span className="text-xs font-bold text-slate-800 truncate">
              {user.fullName}
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-blue-light text-brand-blue">
              {user.planTier}
            </span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition",
                  active
                    ? "bg-brand-blue text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-slate-50">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Globe className="w-3.5 h-3.5" />
              {locale.toUpperCase()}
            </span>
            <div className="flex gap-1">
              {(["ar", "fr", "en"] as Locale[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLocale(l)}
                  className={cn(
                    "px-2 py-0.5 text-[11px] font-bold rounded-md transition",
                    locale === l
                      ? "bg-brand-blue text-white"
                      : "text-slate-500 hover:bg-slate-200"
                  )}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-brand-red hover:bg-brand-red-light transition"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.nav.logout}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 start-0 w-72 bg-white shadow-xl flex flex-col">
            <div className="px-4 py-4 border-b border-slate-100 flex items-center justify-between">
              <ContaDZLogo size="sm" />
              <button
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium",
                      active
                        ? "bg-brand-blue text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-100 space-y-2">
              <div className="flex gap-1 justify-center">
                {(["ar", "fr", "en"] as Locale[]).map((l) => (
                  <button
                    key={l}
                    onClick={() => setLocale(l)}
                    className={cn(
                      "px-3 py-1 text-xs font-bold rounded-lg",
                      locale === l ? "bg-brand-blue text-white" : "bg-slate-100 text-slate-600"
                    )}
                  >
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
              <button
                onClick={logout}
                className="w-full btn-danger text-xs py-2"
              >
                <LogOut className="w-4 h-4" />
                {t.nav.logout}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:ps-64 flex flex-col min-w-0">
        {/* Top Mobile Header (inspired by attached mobile dashboard mockup) */}
        <header className="lg:hidden sticky top-0 z-20 bg-brand-blue text-white px-4 py-3 flex items-center justify-between shadow-sm no-print">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded-lg bg-white/15"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <ContaDZLogo light size="sm" />
          <div className="flex items-center gap-1">
            {(["ar", "fr"] as Locale[]).map((l) => (
              <button
                key={l}
                onClick={() => setLocale(l)}
                className={cn(
                  "px-2 py-1 rounded text-[11px] font-bold",
                  locale === l ? "bg-white text-brand-blue" : "bg-white/15 text-white"
                )}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Bottom Mobile Nav (matching attached mobile UI concept) */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-5 z-20 no-print">
          {mobileTabs.map((tab) => {
            const active = pathname === tab.href;
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg text-[10px] font-semibold",
                  active ? "text-brand-blue" : "text-slate-500"
                )}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
