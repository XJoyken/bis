import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Cpu, Database, FileText, RefreshCw, Send, Sparkles } from "lucide-react";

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
  type AdvisorStatusResponse,
  type ScenarioOption,
} from "@/features/advisor/types";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";

interface AdvisorSessionState {
  userId: number | null;
  companyId: number | null;
  selectedScenarioId: number | null;
  questionInput: string;
  qaByContext: Record<string, AdvisorResponse>;
}

const DEFAULT_PROMPTS_EN = [
  "How should we recover margin in our worst-performing segment over the next two quarters?",
  "What downside risks emerge from interest-rate hikes and competitor discounting?",
  "Which pricing and OPEX efficiency levers maximize net profit without losing share?",
  "How should we prioritize open high-severity anomalies to protect cash conversion?",
];

const DEFAULT_PROMPTS_RU = [
  "Как восстановить маржу в наиболее отстающем сегменте за 2 квартала?",
  "Какие риски несет рост ключевой ставки и агрессия конкурентов?",
  "Какой рычаг ценообразования и OPEX даст максимальный рост прибыли?",
  "Как закрыть открытые критические аномалии и ускорить денежный поток?",
];

// Preserves selected scenario, question draft, and Q&A answers across tab navigation
let advisorSession: AdvisorSessionState = {
  userId: null,
  companyId: null,
  selectedScenarioId: null,
  questionInput: "",
  qaByContext: {},
};

function syncAdvisorSessionScope(userId: number | null, companyId: number | null): AdvisorSessionState {
  if (advisorSession.userId !== userId) {
    advisorSession = {
      userId,
      companyId,
      selectedScenarioId: null,
      questionInput: "",
      qaByContext: {},
    };
  } else if (advisorSession.companyId !== companyId) {
    advisorSession = {
      ...advisorSession,
      companyId,
      selectedScenarioId: null,
    };
  }
  return advisorSession;
}

function buildQaKey(
  companyId: number | null,
  scenarioId: number | null,
  locale: string,
  effectiveMode: string
): string {
  return `${companyId ?? "none"}:${scenarioId ?? "none"}:${locale}:${effectiveMode}`;
}

export function AdvisorPage() {
  const { user } = useAuth();
  const { selectedCompanyId, selectedCompany } = useCompany();
  const { locale, t } = useI18n();
  const queryClient = useQueryClient();

  const [, forceSessionRender] = useState(0);
  const bumpSession = () => forceSessionRender((n) => n + 1);

  const session = syncAdvisorSessionScope(user?.id ?? null, selectedCompanyId);
  const selectedScenarioId = session.selectedScenarioId;
  const questionInput = session.questionInput;

  const updateScenarioId = (nextId: number | null) => {
    advisorSession = { ...advisorSession, selectedScenarioId: nextId };
    bumpSession();
  };

  const updateQuestionInput = (nextValue: string) => {
    advisorSession = { ...advisorSession, questionInput: nextValue };
    bumpSession();
  };

  const statusQuery = useQuery<AdvisorStatusResponse>({
    queryKey: ["advisor-status"],
    queryFn: () => apiRequest<AdvisorStatusResponse>("/advisor/status", { cache: "no-store" }),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });

  const effectiveMode = statusQuery.data?.effective_mode ?? "offline_analytical_engine";
  const qaKey = buildQaKey(selectedCompanyId, selectedScenarioId, locale, effectiveMode);
  const qaResponse = session.qaByContext[qaKey] ?? null;

  const scenariosQuery = useQuery<ScenarioOption[]>({
    queryKey: ["advisor-scenarios", selectedCompanyId, locale],
    queryFn: () =>
      apiRequest<ScenarioOption[]>(
        `/scenarios?company_id=${selectedCompanyId}&locale=${locale}`
      ),
    enabled: selectedCompanyId !== null,
    staleTime: 5 * 60 * 1000,
  });

  const briefQueryKey = [
    "advisor-brief",
    selectedCompanyId,
    selectedScenarioId,
    locale,
    effectiveMode,
  ] as const;

  // Hydrates only from server cache (204 when empty) — never auto-generates reports on mount/tab switch
  const briefCacheQuery = useQuery<AdvisorResponse | null>({
    queryKey: briefQueryKey,
    queryFn: async () => {
      const params = new URLSearchParams({
        company_id: String(selectedCompanyId),
        locale,
        cache_only: "true",
      });
      if (selectedScenarioId !== null) {
        params.set("scenario_id", String(selectedScenarioId));
      }
      const res = await apiRequest<AdvisorResponse | undefined>(
        `/advisor/brief?${params.toString()}`,
        { cache: "no-store" }
      );
      return res ?? null;
    },
    enabled: selectedCompanyId !== null && statusQuery.isSuccess,
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const generateBriefMutation = useMutation<
    AdvisorResponse,
    Error,
    { companyId: number; scenarioId: number | null; locale: "en" | "ru"; mode: string }
  >({
    mutationFn: ({ companyId, scenarioId, locale: reqLocale }) => {
      const params = new URLSearchParams({
        company_id: String(companyId),
        locale: reqLocale,
        refresh: "true",
      });
      if (scenarioId !== null) {
        params.set("scenario_id", String(scenarioId));
      }
      return apiRequest<AdvisorResponse>(`/advisor/brief?${params.toString()}`, {
        cache: "no-store",
      });
    },
    onSuccess: (res, vars) => {
      const targetKey = [
        "advisor-brief",
        vars.companyId,
        vars.scenarioId,
        vars.locale,
        vars.mode,
      ] as const;
      queryClient.setQueryData<AdvisorResponse | null>(targetKey, res);
      const nextQa = { ...advisorSession.qaByContext };
      delete nextQa[buildQaKey(vars.companyId, vars.scenarioId, vars.locale, vars.mode)];
      advisorSession = { ...advisorSession, qaByContext: nextQa };
      bumpSession();
    },
  });

  const askMutation = useMutation<
    AdvisorResponse,
    Error,
    { payload: AdvisorAskRequest; targetQaKey: string }
  >({
    mutationFn: ({ payload }) =>
      apiRequest<AdvisorResponse>("/advisor/ask", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (res, vars) => {
      advisorSession = {
        ...advisorSession,
        qaByContext: {
          ...advisorSession.qaByContext,
          [vars.targetQaKey]: res,
        },
      };
      bumpSession();
    },
  });

  const activeResponse = qaResponse ?? briefCacheQuery.data ?? null;
  const isBusy = generateBriefMutation.isPending || askMutation.isPending;
  const hasError = generateBriefMutation.isError || askMutation.isError;
  const displayMode = activeResponse?.mode ?? effectiveMode;

  const handleGenerateBrief = () => {
    if (selectedCompanyId === null || isBusy) return;
    askMutation.reset();
    generateBriefMutation.mutate({
      companyId: selectedCompanyId,
      scenarioId: selectedScenarioId,
      locale,
      mode: effectiveMode,
    });
  };

  const handleAsk = (questionText: string) => {
    const cleaned = questionText.trim();
    if (selectedCompanyId === null || cleaned.length < 3 || isBusy) return;
    updateQuestionInput(cleaned);
    generateBriefMutation.reset();
    askMutation.mutate({
      payload: {
        company_id: selectedCompanyId,
        question: cleaned,
        scenario_id: selectedScenarioId,
        locale,
      },
      targetQaKey: qaKey,
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleAsk(questionInput);
  };

  const snapshot = activeResponse?.context_snapshot ?? null;
  const suggestedPrompts =
    activeResponse && activeResponse.follow_up_prompts.length > 0
      ? activeResponse.follow_up_prompts
      : locale === "ru"
        ? DEFAULT_PROMPTS_RU
        : DEFAULT_PROMPTS_EN;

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
              variant={displayMode === "llm" ? "default" : "success"}
              className="gap-1"
            >
              <Cpu className="h-3 w-3" />
              {t(`advisor.mode.${displayMode}`)}
            </Badge>
            {displayMode === "llm" && activeResponse?.model_used && (
              <Badge variant="outline" className="font-mono text-xs">
                {activeResponse.model_used}
              </Badge>
            )}
            {activeResponse?.cached && (
              <Badge variant="outline" className="gap-1 text-xs">
                <Database className="h-3 w-3" />
                {t("advisor.mode.cachedBadge")}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{t("advisor.subtitle")}</p>
        </div>

        <Button
          type="button"
          className="w-full sm:w-auto"
          onClick={handleGenerateBrief}
          disabled={selectedCompanyId === null || isBusy || statusQuery.isPending}
        >
          {activeResponse ? <RefreshCw className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
          {isBusy
            ? t("advisor.controls.generating")
            : activeResponse
              ? t("advisor.controls.regenerateBrief")
              : t("advisor.controls.generateBrief")}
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
                  updateScenarioId(e.target.value ? Number(e.target.value) : null)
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
                onChange={(e) => updateQuestionInput(e.target.value)}
                placeholder={t("advisor.controls.askPlaceholder")}
                className="flex-1"
              />
              <Button
                type="submit"
                className="w-full shrink-0 sm:w-auto"
                disabled={
                  selectedCompanyId === null ||
                  isBusy ||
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
              {displayMode === "llm"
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

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>{t("advisor.controls.suggestedTitle")}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestedPrompts.map((prompt) => (
                <Button
                  key={prompt}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-auto whitespace-normal py-1.5 text-left text-xs"
                  onClick={() => handleAsk(prompt)}
                  disabled={selectedCompanyId === null || isBusy}
                >
                  {prompt}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {isBusy && !activeResponse ? (
        <Card>
          <CardContent className="flex h-44 items-center justify-center text-sm text-muted-foreground">
            {t("advisor.states.loading")}
          </CardContent>
        </Card>
      ) : hasError && !activeResponse ? (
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
      ) : (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Bot className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold">{t("advisor.states.emptyTitle")}</h2>
              <p className="max-w-lg text-sm text-muted-foreground">
                {effectiveMode === "llm"
                  ? t("advisor.states.emptyOnlineDescription")
                  : t("advisor.states.emptyOfflineDescription")}
              </p>
            </div>
            <Button
              type="button"
              onClick={handleGenerateBrief}
              disabled={selectedCompanyId === null || isBusy || statusQuery.isPending}
            >
              <FileText className="h-4 w-4" />
              {t("advisor.controls.generateBrief")}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
