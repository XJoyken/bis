import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CompetitorBenchmarkSection } from "@/features/competitors/CompetitorBenchmarkSection";
import { MacroOverlaySection } from "@/features/competitors/MacroOverlaySection";
import type {
  CompetitorComparisonResponse,
  CompetitorMetric,
  MacroCompanyMetric,
  MacroOverlayResponse,
  MacroSeriesCode,
} from "@/features/competitors/types";
import { apiRequest } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";

export function CompetitorsPage() {
  const { selectedCompanyId, selectedCompany } = useCompany();
  const { t } = useI18n();

  const [metric, setMetric] = useState<CompetitorMetric>("revenue");
  const [startYear, setStartYear] = useState<number>(2021);
  const [endYear, setEndYear] = useState<number>(2026);
  const [seriesCode, setSeriesCode] = useState<MacroSeriesCode>("CPI_YOY");
  const [companyMetric, setCompanyMetric] = useState<MacroCompanyMetric>("revenue");

  const comparisonQuery = useQuery<CompetitorComparisonResponse>({
    queryKey: ["competitors-comparison", startYear, endYear, metric],
    queryFn: () => {
      const params = new URLSearchParams({
        start_year: String(startYear),
        end_year: String(endYear),
        metric,
      });
      return apiRequest<CompetitorComparisonResponse>(`/competitors/comparison?${params.toString()}`);
    },
  });

  const macroQuery = useQuery<MacroOverlayResponse>({
    queryKey: ["competitors-macro-overlay", selectedCompanyId, seriesCode, companyMetric],
    queryFn: () => {
      const params = new URLSearchParams({
        series_code: seriesCode,
        company_metric: companyMetric,
      });
      if (selectedCompanyId !== null) {
        params.set("company_id", String(selectedCompanyId));
      }
      return apiRequest<MacroOverlayResponse>(`/competitors/macro-overlay?${params.toString()}`);
    },
    enabled: selectedCompanyId !== null,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">{t("competitors.title")}</h1>
          {selectedCompany && (
            <Badge variant="secondary" className="font-mono">
              {selectedCompany.ticker}
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">{t("competitors.subtitle")}</p>
      </div>

      {comparisonQuery.isError ? (
        <Card>
          <CardContent className="flex h-36 items-center justify-center text-sm text-destructive">
            {t("competitors.states.error")}
          </CardContent>
        </Card>
      ) : (
        <CompetitorBenchmarkSection
          data={comparisonQuery.data}
          isLoading={comparisonQuery.isLoading}
          metric={metric}
          startYear={startYear}
          endYear={endYear}
          onMetricChange={setMetric}
          onStartYearChange={setStartYear}
          onEndYearChange={setEndYear}
        />
      )}

      {macroQuery.isError ? (
        <Card>
          <CardContent className="flex h-36 items-center justify-center text-sm text-destructive">
            {t("competitors.states.error")}
          </CardContent>
        </Card>
      ) : (
        <MacroOverlaySection
          data={macroQuery.data}
          isLoading={macroQuery.isLoading}
          seriesCode={seriesCode}
          companyMetric={companyMetric}
          onSeriesChange={setSeriesCode}
          onCompanyMetricChange={setCompanyMetric}
        />
      )}
    </div>
  );
}
