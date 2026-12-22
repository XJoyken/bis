import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DrilldownExplorer, type DrilldownState } from "@/features/dashboard/DrilldownExplorer";
import { KpiCardsGrid } from "@/features/dashboard/KpiCardsGrid";
import { PlanVsActualSection } from "@/features/dashboard/PlanVsActualSection";
import type { DashboardSummaryResponse, DrilldownResponse } from "@/features/dashboard/types";
import { apiRequest } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";

const INITIAL_DRILLDOWN: DrilldownState = {
  granularity: "year",
  year: null,
  quarter: null,
  region: null,
  productLine: null,
};

export function DashboardPage() {
  const { companies, selectedCompanyId, selectedCompany, setSelectedCompanyId } = useCompany();
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const companyIdParam = searchParams.get("company_id");
  const appliedCompanyParamRef = useRef<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [drilldown, setDrilldown] = useState<DrilldownState>(INITIAL_DRILLDOWN);

  useEffect(() => {
    if (!companyIdParam) {
      appliedCompanyParamRef.current = null;
      return;
    }
    if (companies.length === 0 || appliedCompanyParamRef.current === companyIdParam) {
      return;
    }
    const parsedId = Number(companyIdParam);
    if (Number.isInteger(parsedId) && companies.some((c) => c.id === parsedId)) {
      appliedCompanyParamRef.current = companyIdParam;
      setSelectedCompanyId(parsedId);
    }
  }, [companyIdParam, companies, setSelectedCompanyId]);

  const summaryQuery = useQuery<DashboardSummaryResponse>({
    queryKey: ["dashboard-summary", selectedCompanyId, selectedYear],
    queryFn: () => {
      const params = new URLSearchParams({ year: String(selectedYear) });
      if (selectedCompanyId !== null) {
        params.set("company_id", String(selectedCompanyId));
      }
      return apiRequest<DashboardSummaryResponse>(`/dashboard/summary?${params.toString()}`);
    },
    enabled: selectedCompanyId !== null,
  });

  const drilldownQuery = useQuery<DrilldownResponse>({
    queryKey: ["dashboard-drilldown", selectedCompanyId, drilldown],
    queryFn: () => {
      const params = new URLSearchParams({ granularity: drilldown.granularity });
      if (selectedCompanyId !== null) params.set("company_id", String(selectedCompanyId));
      if (drilldown.year !== null) params.set("year", String(drilldown.year));
      if (drilldown.quarter !== null) params.set("quarter", String(drilldown.quarter));
      if (drilldown.region !== null) params.set("region", drilldown.region);
      if (drilldown.productLine !== null) params.set("product_line", drilldown.productLine);
      return apiRequest<DrilldownResponse>(`/dashboard/drilldown?${params.toString()}`);
    },
    enabled: selectedCompanyId !== null,
  });

  const availableYears = summaryQuery.data?.available_years ?? [2021, 2022, 2023, 2024, 2025, 2026];
  const brandColor = selectedCompany?.brand_color ?? "#2563eb";

  const handleRefresh = () => {
    if (selectedCompanyId === null) return;
    void summaryQuery.refetch();
    void drilldownQuery.refetch();
  };

  const handleSelectPlanPeriod = (year: number, quarter: number) => {
    setDrilldown((prev) => ({
      ...prev,
      granularity: "month",
      year,
      quarter,
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{t("dashboard.title")}</h1>
            {selectedCompany && (
              <Badge variant="secondary" className="font-mono">
                {selectedCompany.ticker}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{t("dashboard.subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground min-w-0">
            <span>{t("dashboard.controls.fiscalYear")}</span>
            <select
              aria-label={t("dashboard.controls.fiscalYear")}
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-base sm:text-sm font-medium text-foreground"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {t("dashboard.controls.yearOption", { year: yr })}
                </option>
              ))}
            </select>
          </label>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={selectedCompanyId === null}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t("dashboard.controls.refresh")}
          </Button>
        </div>
      </div>

      {selectedCompanyId === null ||
      summaryQuery.isPending ||
      (!summaryQuery.data && summaryQuery.isFetching) ? (
        <Card>
          <CardContent className="flex h-40 items-center justify-center text-sm text-muted-foreground">
            {t("dashboard.states.loading")}
          </CardContent>
        </Card>
      ) : summaryQuery.isError || !summaryQuery.data ? (
        <Card>
          <CardContent className="flex h-40 items-center justify-center text-sm text-destructive">
            {t("dashboard.states.error")}
          </CardContent>
        </Card>
      ) : (
        <>
          <KpiCardsGrid kpis={summaryQuery.data.kpis} />

          <PlanVsActualSection
            year={summaryQuery.data.year}
            points={summaryQuery.data.plan_vs_actual}
            brandColor={brandColor}
            onSelectPeriod={handleSelectPlanPeriod}
          />

          <DrilldownExplorer
            data={drilldownQuery.data}
            isLoading={selectedCompanyId === null || drilldownQuery.isPending}
            state={drilldown}
            brandColor={brandColor}
            onChange={setDrilldown}
            onReset={() => setDrilldown(INITIAL_DRILLDOWN)}
          />
        </>
      )}
    </div>
  );
}
