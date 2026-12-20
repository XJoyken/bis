import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "./api";
import { useAuth } from "./auth-context";

export interface CompanyBrief {
  id: number;
  slug: string;
  name: string;
  ticker: string;
  sector: string;
  headquarters: string;
  is_primary: boolean;
  brand_color: string;
}

interface CompanyContextValue {
  companies: CompanyBrief[];
  selectedCompanyId: number | null;
  selectedCompany: CompanyBrief | null;
  setSelectedCompanyId: (id: number) => void;
  isLoading: boolean;
}

const CompanyContext = createContext<CompanyContextValue | null>(null);

export function CompanyProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null);

  const { data: companies = [], isLoading } = useQuery<CompanyBrief[]>({
    queryKey: ["companies"],
    queryFn: () => apiRequest<CompanyBrief[]>("/dashboard/companies"),
    enabled: Boolean(user),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (companies.length > 0 && (selectedCompanyId === null || !companies.some((c) => c.id === selectedCompanyId))) {
      const primary = companies.find((c) => c.is_primary) ?? companies[0];
      setSelectedCompanyId(primary.id);
    }
  }, [companies, selectedCompanyId]);

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId) ?? null,
    [companies, selectedCompanyId]
  );

  const value = useMemo(
    () => ({ companies, selectedCompanyId, selectedCompany, setSelectedCompanyId, isLoading }),
    [companies, selectedCompanyId, selectedCompany, isLoading]
  );

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompany(): CompanyContextValue {
  const ctx = useContext(CompanyContext);
  if (!ctx) {
    throw new Error("useCompany must be used within CompanyProvider");
  }
  return ctx;
}
