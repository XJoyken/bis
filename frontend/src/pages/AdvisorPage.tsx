import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Bot, Cpu, FileText, Send, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RecommendationCard } from "@/features/advisor/RecommendationCard";
import {
  formatAdvisorNum,
  formatAdvisorSigned,
  type AdvisorAskRequest,
  type AdvisorResponse,
  type ScenarioOption,
} from "@/features/advisor/types";
import { apiRequest } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";

export function AdvisorPage() {
  const { selectedCompanyId, selectedCompany } = useCompany();
  const { locale, t } = useI18n();

  const [selectedScenarioId, setSelectedScenarioId] = useState<number | null>(null);
  const [questionInput, setQuestionInput] = useState("");
  const [qaResponse, setQaResponse] = useState<AdvisorResponse | null>(null);

  const scenariosQuery = useQuery<ScenarioOption[]>({
    queryKey: ["advisor-scenarios", selectedCompanyId, locale],
    queryFn: () =>
      apiRequest<ScenarioOption[]>(
        `/scenarios?company_id=${selectedCompanyId}&locale=${locale}`
      ),
    enabled: selectedCompanyId !== null,
  });

  const briefQuery = useQuery<AdvisorResponse>({
    queryKey: ["advisor-brief", selectedCompanyId, selectedScenarioId, locale],
    queryFn: () => {
      const params = new URLSearchParams({
        company_id: String(selectedCompanyId),
        locale,
      });
      if (selectedScenarioId !== null) {
        params.set("scenario_id", String(selectedScenarioId));
      }
      return apiRequest<AdvisorResponse>(`/advisor/brief?${params.toString()}`);
    },
    enabled: selectedCompanyId !== null,
  });

  const askMutation = useMutation<AdvisorResponse, Error, AdvisorAskRequest>({
    mutationFn: (payload) =>
      apiRequest<AdvisorResponse>("/advisor/ask", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setQaResponse(res);
    },
  });

  useEffect(() => {
    setSelectedScenarioId(null);
    setQaResponse(null);
  }, [selectedCompanyId]);

  useEffect(() => {
    setQaResponse(null);
  }, [selectedScenarioId, locale]);

  const activeResponse = qaResponse ?? briefQuery.data ?? null;
  const isBusy = briefQuery.isFetching || askMutation.isPending;

  const handleGenerateBrief = () => {
    setQaResponse(null);
    askMutation.reset();
    void briefQuery.refetch();
  };

  const handleAsk = (questionText: string) => {
    const cleaned = questionText.trim();
    if (selectedCompanyId === null || cleaned.length < 3) return;
    setQuestionInput(cleaned);
    askMutation.mutate({
      company_id: selectedCompanyId,
      question: cleaned,
      scenario_id: selectedScenarioId,
      locale,
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleAsk(questionInput);
  };

  const modeKey = activeResponse?.mode ?? "offline_analytical_engine";
  const snapshot = activeResponse?.context_snapshot ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{t("advisor.title")}</h1>
            {selectedCompany && (
              <Badge variant="secondary" className="font-mono">
                {selectedCompany.ticker}
              </Badge>
            )}
            <Badge
              variant={modeKey === "llm" ? "default" : "success"}
              className="gap-1"
            >
              <Cpu className="h-3 w-3" />
              {t(`advisor.mode.${modeKey}`)}
            </Badge>
            {modeKey === "llm" && activeResponse?.model_used && (
              <Badge variant="outline" className="font-mono text-xs">
                {activeResponse.model_used}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{t("advisor.subtitle")}</p>
        </div>

        <Button
          type="button"
          className="w-full sm:w-auto"
          onClick={handleGenerateBrief}
          disabled={selectedCompanyId === null || isBusy}
        >
          <FileText className="h-4 w-4" />
          {isBusy ? t("advisor.controls.generating") : t("advisor.controls.generateBrief")}
        </Button>
      </div>

      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
            <label className="min-w-0 space-y-1.5 text-xs font-medium text-muted-foreground lg:col-span-4">
              <span>{t("advisor.controls.scenarioLabel")}</span>
              <select
                aria-label={t("advisor.controls.scenarioLabel")}
                value={selectedScenarioId ?? ""}
                onChange={(e) =>
                  setSelectedScenarioId(e.target.value ? Number(e.target.value) : null)
                }
                className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-base font-medium text-foreground sm:text-sm"
              >
                <option value="">{t("advisor.controls.scenarioNone")}</option>
                {(scenariosQuery.data ?? []).map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.name}
                  </option>
                ))}
              </select>
            </label>

            <form
              onSubmit={handleFormSubmit}
              className="flex flex-col gap-2 sm:flex-row lg:col-span-8"
            >
              <Input
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder={t("advisor.controls.askPlaceholder")}
                className="flex-1"
              />
              <Button
                type="submit"
                className="w-full shrink-0 sm:w-auto"
                disabled={
                  selectedCompanyId === null ||
                  askMutation.isPending ||
                  questionInput.trim().length < 3
                }
              >
                <Send className="h-4 w-4" />
                {t("advisor.controls.askButton")}
              </Button>
            </form>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
            <span>
              {modeKey === "llm"
                ? activeResponse?.model_used
                  ? t("advisor.mode.llmHintWithModel", { model: activeResponse.model_used })
                  : t("advisor.mode.llmHint")
                : t("advisor.mode.offlineHint")}
            </span>
            {snapshot?.selected_scenario_name && (
              <Badge variant="outline">
                {t("advisor.snapshot.scenarioBadge", { name: snapshot.selected_scenario_name })}
              </Badge>
            )}
          </div>

          {activeResponse && activeResponse.follow_up_prompts.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span>{t("advisor.controls.suggestedTitle")}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeResponse.follow_up_prompts.map((prompt) => (
                  <Button
                    key={prompt}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-auto whitespace-normal py-1.5 text-left text-xs"
                    onClick={() => handleAsk(prompt)}
                    disabled={askMutation.isPending}
                  >
                    {prompt}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {(selectedCompanyId === null || briefQuery.isPending || briefQuery.isFetching) &&
      !activeResponse ? (
        <Card>
          <CardContent className="flex h-44 items-center justify-center text-sm text-muted-foreground">
            {t("advisor.states.loading")}
          </CardContent>
        </Card>
      ) : (briefQuery.isError && !activeResponse) || askMutation.isError ? (
        <Card>
          <CardContent className="flex h-36 items-center justify-center text-sm text-destructive">
            {t("advisor.states.error")}
          </CardContent>
        </Card>
      ) : activeResponse && snapshot ? (
        <>
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-sm">{t("advisor.snapshot.title")}</CardTitle>
                <span className="text-xs text-muted-foreground">
                  {t("advisor.snapshot.asOf", { period: snapshot.latest_period })}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6">
                <div className="min-w-0 rounded-md border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    {t("advisor.snapshot.ltmRevenue")}
                  </div>
                  <div className="text-sm font-bold tabular-nums">
                    {t("advisor.units.usdM", {
                      value: formatAdvisorNum(snapshot.ltm_revenue, locale, 1),
                    })}
                  </div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {t("advisor.units.yoyPct", {
                      value: formatAdvisorSigned(snapshot.revenue_yoy_pct, locale, 1),
                    })}
                  </div>
                </div>

                <div className="min-w-0 rounded-md border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    {t("advisor.snapshot.ebitdaMargin")}
                  </div>
                  <div className="text-sm font-bold tabular-nums">
                    {t("advisor.units.pct", {
                      value: formatAdvisorNum(snapshot.ltm_ebitda_margin_pct, locale, 1),
                    })}
                  </div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">
                    {t("advisor.units.usdM", {
                      value: formatAdvisorNum(snapshot.ltm_net_profit, locale, 1),
                    })}
                  </div>
                </div>

                <div className="min-w-0 rounded-md border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    {t("advisor.snapshot.worstSegment")}
                  </div>
                  <div className="truncate text-xs font-bold" title={snapshot.worst_segment_label}>
                    {snapshot.worst_segment_label}
                  </div>
                  <div className="text-[11px] text-rose-600 dark:text-rose-400 tabular-nums">
                    {t("advisor.units.pct", {
                      value: formatAdvisorSigned(snapshot.worst_segment_variance_pct, locale, 1),
                    })}
                  </div>
                </div>

                <div className="min-w-0 rounded-md border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    {t("advisor.snapshot.openAnomalies")}
                  </div>
                  <div className="text-sm font-bold tabular-nums">
                    {snapshot.open_high_anomalies}
                  </div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    {snapshot.top_anomaly_title ?? "—"}
                  </div>
                </div>

                <div className="min-w-0 rounded-md border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    {t("advisor.snapshot.marketShare")}
                  </div>
                  <div className="text-sm font-bold tabular-nums">
                    {t("advisor.units.pct", {
                      value: formatAdvisorNum(snapshot.market_share_pct, locale, 1),
                    })}
                  </div>
                  <div className="truncate text-[11px] text-muted-foreground tabular-nums">
                    {t("advisor.units.pp", {
                      value: formatAdvisorSigned(snapshot.competitor_share_gap_pp, locale, 1),
                    })}
                  </div>
                </div>

                <div className="min-w-0 rounded-md border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    {t("advisor.snapshot.macro")}
                  </div>
                  <div className="text-sm font-bold tabular-nums">
                    {t("advisor.units.pct", {
                      value: formatAdvisorNum(snapshot.latest_fed_funds, locale, 2),
                    })}
                  </div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">
                    {t("advisor.units.cpiPct", {
                      value: formatAdvisorNum(snapshot.latest_cpi_yoy, locale, 2),
                    })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-primary/30 bg-primary/[0.03]">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-primary" />
                <CardTitle>{t("advisor.brief.summaryTitle")}</CardTitle>
              </div>
              {activeResponse.question && (
                <CardDescription className="pt-1 font-medium text-foreground">
                  {t("advisor.brief.questionLabel")}: {activeResponse.question}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-foreground">
                {activeResponse.executive_summary}
              </p>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <h2 className="text-lg font-semibold tracking-tight">
              {t("advisor.brief.recommendationsTitle")}
            </h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {activeResponse.recommendations.map((rec, idx) => (
                <RecommendationCard key={`${rec.title}-${idx}`} recommendation={rec} index={idx} />
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
