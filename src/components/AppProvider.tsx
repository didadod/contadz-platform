"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { TRANSLATIONS } from "@/lib/i18n";
import { installStaticApi } from "@/lib/static-api";
import type { Locale, SafeUser } from "@/lib/types";

const STATIC_MODE = process.env.NEXT_PUBLIC_STATIC_MODE === "true";
const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

if (STATIC_MODE && typeof window !== "undefined") {
  installStaticApi();
}

interface AppContextValue {
  user: SafeUser | null;
  loadingUser: boolean;
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (typeof TRANSLATIONS)["ar"];
  refreshUser: () => Promise<SafeUser | null>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [locale, setLocaleState] = useState<Locale>("ar");

  useEffect(() => {
    const saved = window.localStorage.getItem("contadz_locale") as Locale | null;
    if (saved === "ar" || saved === "fr" || saved === "en") {
      setLocaleState(saved);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = TRANSLATIONS[locale].dir;
    window.localStorage.setItem("contadz_locale", locale);
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      if (STATIC_MODE) installStaticApi();
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        return null;
      }
      const data = await res.json();
      setUser(data.user ?? null);
      return data.user ?? null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoadingUser(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    if (STATIC_MODE) installStaticApi();
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    window.location.href = `${BASE_PATH}/login`;
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        loadingUser,
        locale,
        setLocale,
        t: TRANSLATIONS[locale],
        refreshUser,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
