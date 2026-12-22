import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, apiRequest, getStoredToken, setStoredToken } from "./api";
import { type Locale, useI18n } from "./i18n";

export type RoleCode = "executive" | "analyst" | "admin";

export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  department: string;
  preferred_locale: Locale;
  role_code: RoleCode;
  role_name: string;
  is_active: boolean;
}

export interface DemoAccountInfo {
  role_code: RoleCode;
  role_name: string;
  email: string;
  full_name: string;
  department: string;
}

export interface AuthLoginConfig {
  demo_login_enabled: boolean;
  demo_accounts: DemoAccountInfo[];
}

interface TokenResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  demoLoginEnabled: boolean;
  demoAccounts: DemoAccountInfo[];
  refreshLoginConfig: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  demoLogin: (role: RoleCode) => Promise<void>;
  logout: () => void;
  updatePreferredLocale: (nextLocale: Locale) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));
  const [demoLoginEnabled, setDemoLoginEnabled] = useState<boolean>(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountInfo[]>([]);
  const { locale, setLocale } = useI18n();
  const queryClient = useQueryClient();

  const refreshLoginConfig = useCallback(async () => {
    try {
      const cfg = await apiRequest<AuthLoginConfig>("/auth/login-config", {
        cache: "no-store",
      });
      setDemoLoginEnabled(Boolean(cfg.demo_login_enabled));
      setDemoAccounts(cfg.demo_login_enabled ? cfg.demo_accounts : []);
    } catch {
      setDemoLoginEnabled(false);
      setDemoAccounts([]);
    }
  }, []);

  useEffect(() => {
    void refreshLoginConfig();
  }, [refreshLoginConfig]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setIsLoading(false);
      return;
    }
    const controller = new AbortController();
    apiRequest<UserProfile>("/auth/me", { signal: controller.signal })
      .then((profile) => {
        setUser(profile);
        const savedLocal = localStorage.getItem("stratos_locale");
        if (!savedLocal && (profile.preferred_locale === "ru" || profile.preferred_locale === "en")) {
          setLocale(profile.preferred_locale);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setStoredToken(null);
        }
        setUser(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });
    return () => controller.abort();
  }, [setLocale]);

  const syncActiveLocaleToProfile = useCallback(
    async (profile: UserProfile): Promise<UserProfile> => {
      if (profile.preferred_locale !== locale) {
        try {
          return await apiRequest<UserProfile>("/auth/me", {
            method: "PATCH",
            body: JSON.stringify({ preferred_locale: locale }),
          });
        } catch {
          return profile;
        }
      }
      return profile;
    },
    [locale]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<TokenResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(res.access_token);
      const synced = await syncActiveLocaleToProfile(res.user);
      setUser(synced);
      queryClient.clear();
    },
    [queryClient, syncActiveLocaleToProfile]
  );

  const demoLogin = useCallback(
    async (role: RoleCode) => {
      const res = await apiRequest<TokenResponse>("/auth/demo-login", {
        method: "POST",
        body: JSON.stringify({ role }),
      });
      setStoredToken(res.access_token);
      const synced = await syncActiveLocaleToProfile(res.user);
      setUser(synced);
      queryClient.clear();
    },
    [queryClient, syncActiveLocaleToProfile]
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const updatePreferredLocale = useCallback(
    async (nextLocale: Locale) => {
      setLocale(nextLocale);
      if (getStoredToken()) {
        try {
          const updated = await apiRequest<UserProfile>("/auth/me", {
            method: "PATCH",
            body: JSON.stringify({ preferred_locale: nextLocale }),
          });
          setUser(updated);
        } catch {
          // Local UI state remains updated even if network save fails
        }
      }
    },
    [setLocale]
  );

  const value = useMemo(
    () => ({
      user,
      isLoading,
      demoLoginEnabled,
      demoAccounts,
      refreshLoginConfig,
      login,
      demoLogin,
      logout,
      updatePreferredLocale,
    }),
    [
      user,
      isLoading,
      demoLoginEnabled,
      demoAccounts,
      refreshLoginConfig,
      login,
      demoLogin,
      logout,
      updatePreferredLocale,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
