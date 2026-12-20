import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import enAdmin from "../../locales/en/admin.json";
import enAdvisor from "../../locales/en/advisor.json";
import enAnomalies from "../../locales/en/anomalies.json";
import enCommon from "../../locales/en/common.json";
import enCompetitors from "../../locales/en/competitors.json";
import enDashboard from "../../locales/en/dashboard.json";
import enForecasts from "../../locales/en/forecasts.json";
import enReports from "../../locales/en/reports.json";
import enScenarios from "../../locales/en/scenarios.json";
import enSearch from "../../locales/en/search.json";

import ruAdmin from "../../locales/ru/admin.json";
import ruAdvisor from "../../locales/ru/advisor.json";
import ruAnomalies from "../../locales/ru/anomalies.json";
import ruCommon from "../../locales/ru/common.json";
import ruCompetitors from "../../locales/ru/competitors.json";
import ruDashboard from "../../locales/ru/dashboard.json";
import ruForecasts from "../../locales/ru/forecasts.json";
import ruReports from "../../locales/ru/reports.json";
import ruScenarios from "../../locales/ru/scenarios.json";
import ruSearch from "../../locales/ru/search.json";

export type Locale = "en" | "ru";

type DictNode = string | { [key: string]: DictNode };

const DICTIONARIES: Record<Locale, Record<string, DictNode>> = {
  en: {
    common: enCommon,
    dashboard: enDashboard,
    competitors: enCompetitors,
    anomalies: enAnomalies,
    reports: enReports,
    forecasts: enForecasts,
    scenarios: enScenarios,
    advisor: enAdvisor,
    search: enSearch,
    admin: enAdmin,
  },
  ru: {
    common: ruCommon,
    dashboard: ruDashboard,
    competitors: ruCompetitors,
    anomalies: ruAnomalies,
    reports: ruReports,
    forecasts: ruForecasts,
    scenarios: ruScenarios,
    advisor: ruAdvisor,
    search: ruSearch,
    admin: ruAdmin,
  },
};

const LOCALE_STORAGE_KEY = "stratos_locale";

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function resolveKey(dict: Record<string, DictNode>, key: string): string {
  const parts = key.split(".");
  let current: DictNode | undefined = dict;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = current[part];
    } else {
      return key;
    }
  }
  return typeof current === "string" ? current : key;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    return saved === "ru" ? "ru" : "en";
  });

  useEffect(() => {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      let template = resolveKey(DICTIONARIES[locale], key);
      if (template === key && locale !== "en") {
        template = resolveKey(DICTIONARIES.en, key);
      }
      if (!params) {
        return template;
      }
      return Object.entries(params).reduce(
        (acc, [paramKey, val]) => acc.replaceAll(`{${paramKey}}`, String(val)),
        template
      );
    },
    [locale]
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
}
