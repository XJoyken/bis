import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookmarkPlus,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScenarioChart } from "@/features/scenarios/ScenarioChart";
import { ScenarioCompareTable } from "@/features/scenarios/ScenarioCompareTable";
import {
  DEFAULT_LEVERS,
  LEVER_CONFIGS,
  PRESET_LEVERS,
  SCENARIO_HORIZONS,
  formatScenarioNumber,
  formatSigned,
  riskBadgeVariant,
  type LeverKey,
  type ScenarioCreateRequest,
  type ScenarioLevers,
  type ScenarioResponse,
  type ScenarioSimulationResult,
} from "@/features/scenarios/types";
import { ApiError, apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function ScenariosPage() {
  const { companies, selectedCompanyId, selectedCompany, setSelectedCompanyId } = useCompany();
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const companyIdParam = searchParams.get("company_id");
  const scenarioIdParam = searchParams.get("scenario_id");
  const appliedCompanyParamRef = useRef<string | null>(null);
  const appliedScenarioParamRef = useRef<string | null>(null);
  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const [levers, setLevers] = useState<ScenarioLevers>(PRESET_LEVERS.base);
  const [debouncedLevers, setDebouncedLevers] = useState<ScenarioLevers>(PRESET_LEVERS.base);
  const [saveOpen, setSaveOpen] = useState(false);
  const [scenarioName, setScenarioName] = useState("");
  const [scenarioDesc, setScenarioDesc] = useState("");
  const [compareAId, setCompareAId] = useState<number | null>(null);
  const [compareBId, setCompareBId] = useState<number | null>(null);
  const [highlightedScenarioId, setHighlightedScenarioId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!companyIdParam) {
      appliedCompanyParamRef.current = null;
      return;
    }
    if (companies.length === 0 || appliedCompanyParamRef.current === companyIdParam) {
      return;
    }
    const parsedCompanyId = Number(companyIdParam);
    if (Number.isInteger(parsedCompanyId) && companies.some((c) => c.id === parsedCompanyId)) {
      appliedCompanyParamRef.current = companyIdParam;
      setSelectedCompanyId(parsedCompanyId);
    }
  }, [companyIdParam, companies, setSelectedCompanyId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedLevers(levers);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [levers]);

  const simQuery = useQuery<ScenarioSimulationResult>({
    queryKey: ["scenario-simulate", selectedCompanyId, debouncedLevers],
    queryFn: () =>
      apiRequest<ScenarioSimulationResult>("/scenarios/simulate", {
        method: "POST",
        body: JSON.stringify({
          company_id: selectedCompanyId,
          ...debouncedLevers,
        }),
      }),
    enabled: selectedCompanyId !== null,
    placeholderData: (prev) => (prev?.company_id === selectedCompanyId ? prev : undefined),
  });

  const savedQuery = useQuery<ScenarioResponse[]>({
    queryKey: ["scenarios-list", selectedCompanyId, locale],
    queryFn: () =>
      apiRequest<ScenarioResponse[]>(
        `/scenarios?company_id=${selectedCompanyId}&locale=${locale}`
      ),
    enabled: selectedCompanyId !== null,
  });

  useEffect(() => {
    const items = savedQuery.data ?? [];
    if (items.length === 0) {
      setCompareAId(null);
      setCompareBId(null);
      return;
    }
    setCompareAId((prev) => (prev && items.some((s) => s.id === prev) ? prev : items[0].id));
    setCompareBId((prev) =>
      prev && items.some((s) => s.id === prev)
        ? prev
        : (items[1]?.id ?? items[0].id)
    );
  }, [savedQuery.data]);

  useEffect(() => {
    if (!scenarioIdParam) {
      appliedScenarioParamRef.current = null;
      return;
    }
    if (appliedScenarioParamRef.current === scenarioIdParam) {
      return;
    }
    if (companyIdParam) {
      const expectedCompanyId = Number(companyIdParam);
      if (
        Number.isInteger(expectedCompanyId) &&
        companies.some((c) => c.id === expectedCompanyId) &&
        selectedCompanyId !== expectedCompanyId
      ) {
        return;
      }
    }
    const parsedScenarioId = Number(scenarioIdParam);
    if (!Number.isInteger(parsedScenarioId)) {
      return;
    }
    const items = savedQuery.data ?? [];
    const target = items.find((s) => s.id === parsedScenarioId);
    if (!target) {
      return;
    }
    appliedScenarioParamRef.current = scenarioIdParam;
    const targetLevers: ScenarioLevers = {
      horizon_months: target.horizon_months,
      price_change_pct: target.price_change_pct,
      marketing_change_pct: target.marketing_change_pct,
      cost_efficiency_pct: target.cost_efficiency_pct,
      rate_shock_bps: target.rate_shock_bps,
      inflation_shock_pct: target.inflation_shock_pct,
      competitor_aggression_pct: target.competitor_aggression_pct,
    };
    setLevers(targetLevers);
    setDebouncedLevers(targetLevers);
    setCompareAId(target.id);
    setCompareBId((prev) => {
      if (prev && prev !== target.id && items.some((s) => s.id === prev)) {
        return prev;
      }
      return items.find((s) => s.id !== target.id)?.id ?? target.id;
    });
    setHighlightedScenarioId(target.id);
    window.requestAnimationFrame(() => {
      cardRefs.current[target.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [scenarioIdParam, companyIdParam, companies, selectedCompanyId, savedQuery.data]);

  const saveMutation = useMutation<ScenarioResponse, Error, ScenarioCreateRequest>({
    mutationFn: (payload) =>
      apiRequest<ScenarioResponse>("/scenarios", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setSaveOpen(false);
      setScenarioName("");
      setScenarioDesc("");
      void queryClient.invalidateQueries({ queryKey: ["scenarios-list", selectedCompanyId] });
    },
  });

  const deleteMutation = useMutation<void, Error, number>({
    mutationFn: (id) =>
      apiRequest<void>(`/scenarios/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      setDeleteError(null);
      void queryClient.invalidateQueries({ queryKey: ["scenarios-list", selectedCompanyId] });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 403) {
        setDeleteError(t("scenarios.saved.deleteError"));
      } else {
        setDeleteError(t("scenarios.states.error"));
      }
    },
  });

  const handleLeverChange = (key: LeverKey, value: number) => {
    setLevers((prev) => ({ ...prev, [key]: value }));
  };

  const handleRecalculate = () => {
    if (selectedCompanyId === null) return;
    const leversChanged =
      debouncedLevers.horizon_months !== levers.horizon_months ||
      debouncedLevers.price_change_pct !== levers.price_change_pct ||
      debouncedLevers.marketing_change_pct !== levers.marketing_change_pct ||
      debouncedLevers.cost_efficiency_pct !== levers.cost_efficiency_pct ||
      debouncedLevers.rate_shock_bps !== levers.rate_shock_bps ||
      debouncedLevers.inflation_shock_pct !== levers.inflation_shock_pct ||
      debouncedLevers.competitor_aggression_pct !== levers.competitor_aggression_pct;

    setDebouncedLevers(levers);
    if (leversChanged) {
      void queryClient.invalidateQueries({
        queryKey: ["scenario-simulate", selectedCompanyId, levers],
      });
    } else {
      void simQuery.refetch();
    }
  };

  const handleLoadSaved = (sc: ScenarioResponse) => {
    setLevers({
      horizon_months: sc.horizon_months,
      price_change_pct: sc.price_change_pct,
      marketing_change_pct: sc.marketing_change_pct,
      cost_efficiency_pct: sc.cost_efficiency_pct,
      rate_shock_bps: sc.rate_shock_bps,
      inflation_shock_pct: sc.inflation_shock_pct,
      competitor_aggression_pct: sc.competitor_aggression_pct,
    });
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCompanyId === null || scenarioName.trim().length < 2) return;
    saveMutation.mutate({
      company_id: selectedCompanyId,
      name: scenarioName.trim(),
      description: scenarioDesc.trim(),
      ...levers,
    });
  };

  const savedItems = useMemo(() => savedQuery.data ?? [], [savedQuery.data]);
  const scenarioA = useMemo(
    () => savedItems.find((s) => s.id === compareAId) ?? null,
    [savedItems, compareAId]
  );
  const scenarioB = useMemo(
    () => savedItems.find((s) => s.id === compareBId) ?? null,
    [savedItems, compareBId]
  );

  const brandColor = selectedCompany?.brand_color ?? "#2563eb";
  const sim = simQuery.data?.company_id === selectedCompanyId ? simQuery.data : undefined;
  const isSimLoading =
    selectedCompanyId === null || (!sim && (simQuery.isPending || simQuery.isFetching));
  const simErrorDetail =
    simQuery.error instanceof ApiError && simQuery.error.detail ? simQuery.error.detail : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{t("scenarios.title")}</h1>
            {selectedCompany && (
              <Badge variant="secondary" className="font-mono">
                {selectedCompany.ticker}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{t("scenarios.subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setLevers(DEFAULT_LEVERS)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t("scenarios.controls.reset")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRecalculate}
            disabled={selectedCompanyId === null || simQuery.isFetching}
          >
            <Play className="h-3.5 w-3.5" />
            {t("scenarios.controls.recalculate")}
          </Button>
          <Button type="button" size="sm" onClick={() => setSaveOpen((prev) => !prev)}>
            <BookmarkPlus className="h-3.5 w-3.5" />
            {t("scenarios.controls.saveOpen")}
          </Button>
        </div>
      </div>

      {saveOpen && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle>{t("scenarios.saveDialog.title")}</CardTitle>
            <CardDescription>{t("scenarios.saveDialog.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  {t("scenarios.saveDialog.nameLabel")}
                </label>
                <Input
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder={t("scenarios.saveDialog.namePlaceholder")}
                  required
                  minLength={2}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  {t("scenarios.saveDialog.descriptionLabel")}
                </label>
                <Input
                  value={scenarioDesc}
                  onChange={(e) => setScenarioDesc(e.target.value)}
                  placeholder={t("scenarios.saveDialog.descriptionPlaceholder")}
                />
              </div>
              <div className="flex items-center justify-end gap-2 md:col-span-2">
                {saveMutation.isError && (
                  <span className="mr-auto text-xs text-destructive">
                    {t("scenarios.saveDialog.error")}
                  </span>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSaveOpen(false)}
                >
                  {t("scenarios.saveDialog.cancel")}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={saveMutation.isPending || scenarioName.trim().length < 2}
                >
                  {saveMutation.isPending
                    ? t("scenarios.saveDialog.saving")
                    : t("scenarios.saveDialog.confirm")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Sliders className="h-4 w-4 shrink-0 text-primary" />
                <CardTitle>{t("scenarios.controls.title")}</CardTitle>
              </div>
              <select
                aria-label={t("scenarios.controls.horizon")}
                value={levers.horizon_months}
                onChange={(e) =>
                  setLevers((prev) => ({ ...prev, horizon_months: Number(e.target.value) }))
                }
                className="h-9 shrink-0 rounded-md border border-input bg-background px-2 text-base font-medium sm:h-8 sm:text-xs"
              >
                {SCENARIO_HORIZONS.map((m) => (
                  <option key={m} value={m}>
                    {t("scenarios.controls.horizonOption", { months: m })}
                  </option>
                ))}
              </select>
            </div>
            <CardDescription>{t("scenarios.controls.subtitle")}</CardDescription>
            <div className="flex flex-wrap items-center gap-1.5 pt-2">
              <span className="text-[11px] font-medium text-muted-foreground mr-1">
                {t("scenarios.controls.presets.label")}:
              </span>
              {(["base", "growth", "stress"] as const).map((presetKey) => (
                <Button
                  key={presetKey}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 px-2.5 text-xs sm:h-7"
                  onClick={() => setLevers(PRESET_LEVERS[presetKey])}
                >
                  {t(`scenarios.controls.presets.${presetKey}`)}
                </Button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {LEVER_CONFIGS.map((cfg) => {
              const val = levers[cfg.key];
              const formattedVal =
                cfg.unit === "bps"
                  ? t("scenarios.units.bps", { value: formatSigned(val, locale, 0) })
                  : t("scenarios.units.pct", { value: formatSigned(val, locale, 1) });
              return (
                <div key={cfg.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <label htmlFor={`lever-${cfg.key}`} className="min-w-0 font-medium">
                      {t(`scenarios.levers.${cfg.key}`)}
                    </label>
                    <Badge variant="secondary" className="shrink-0 font-mono tabular-nums">
                      {formattedVal}
                    </Badge>
                  </div>
                  <div className="py-1.5">
                    <input
                      id={`lever-${cfg.key}`}
                      type="range"
                      min={cfg.min}
                      max={cfg.max}
                      step={cfg.step}
                      value={val}
                      onChange={(e) => handleLeverChange(cfg.key, Number(e.target.value))}
                      className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-primary"
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {t(`scenarios.levers.${cfg.key}_hint`)}
                  </p>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-6 xl:col-span-7">
          {isSimLoading ? (
            <Card>
              <CardContent className="flex h-48 items-center justify-center text-sm text-muted-foreground">
                {t("scenarios.states.loading")}
              </CardContent>
            </Card>
          ) : simQuery.isError || !sim ? (
            <Card className="border-destructive/40">
              <CardContent className="flex min-h-48 flex-col items-center justify-center gap-3 py-6 text-center">
                <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{t("scenarios.states.error")}</span>
                </div>
                {simErrorDetail && (
                  <p className="max-w-md text-xs text-muted-foreground">
                    {t("scenarios.states.errorDetail", { detail: simErrorDetail })}
                  </p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void simQuery.refetch()}
                  disabled={simQuery.isFetching}
                >
                  <RefreshCw className={cn("h-3.5 w-3.5", simQuery.isFetching && "animate-spin")} />
                  {t("scenarios.states.retry")}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <ShieldAlert className="h-4 w-4 text-muted-foreground" />
                  <span>{t("scenarios.kpis.riskLabel")}</span>
                  <Badge variant={riskBadgeVariant(sim.breakeven_risk_level)}>
                    {t(`scenarios.risk.${sim.breakeven_risk_level}`)}
                  </Badge>
                </div>
                {simQuery.isFetching && (
                  <span className="text-xs text-muted-foreground">
                    {t("scenarios.kpis.recalculating")}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  {
                    key: "revenue",
                    title: t("scenarios.kpis.revenue"),
                    projected: t("scenarios.units.usdM", {
                      value: formatScenarioNumber(sim.projected_totals.revenue, locale, 1),
                    }),
                    baseline: t("scenarios.units.usdM", {
                      value: formatScenarioNumber(sim.baseline_totals.revenue, locale, 1),
                    }),
                    delta: sim.delta_pct.revenue,
                    deltaText: t("scenarios.units.pct", {
                      value: formatSigned(sim.delta_pct.revenue, locale, 1),
                    }),
                  },
                  {
                    key: "net_profit",
                    title: t("scenarios.kpis.netProfit"),
                    projected: t("scenarios.units.usdM", {
                      value: formatScenarioNumber(sim.projected_totals.net_profit, locale, 1),
                    }),
                    baseline: t("scenarios.units.usdM", {
                      value: formatScenarioNumber(sim.baseline_totals.net_profit, locale, 1),
                    }),
                    delta: sim.delta_pct.net_profit,
                    deltaText: t("scenarios.units.pct", {
                      value: formatSigned(sim.delta_pct.net_profit, locale, 1),
                    }),
                  },
                  {
                    key: "cash_flow",
                    title: t("scenarios.kpis.cashFlow"),
                    projected: t("scenarios.units.usdM", {
                      value: formatScenarioNumber(sim.projected_totals.cash_flow, locale, 1),
                    }),
                    baseline: t("scenarios.units.usdM", {
                      value: formatScenarioNumber(sim.baseline_totals.cash_flow, locale, 1),
                    }),
                    delta: sim.delta_pct.cash_flow,
                    deltaText: t("scenarios.units.pct", {
                      value: formatSigned(sim.delta_pct.cash_flow, locale, 1),
                    }),
                  },
                  {
                    key: "market_share_pct",
                    title: t("scenarios.kpis.marketShare"),
                    projected: t("scenarios.units.pct", {
                      value: formatScenarioNumber(sim.projected_totals.market_share_pct, locale, 1),
                    }),
                    baseline: t("scenarios.units.pct", {
                      value: formatScenarioNumber(sim.baseline_totals.market_share_pct, locale, 1),
                    }),
                    delta: sim.delta_pct.market_share_pct,
                    deltaText: t("scenarios.units.pp", {
                      value: formatSigned(sim.delta_pct.market_share_pct, locale, 2),
                    }),
                  },
                ].map((card) => (
                  <Card key={card.key}>
                    <CardContent className="pt-5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          {card.title}
                        </span>
                        <span
                          className={cn(
                            "text-xs font-semibold tabular-nums",
                            card.delta > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : card.delta < 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-muted-foreground"
                          )}
                        >
                          {card.deltaText}
                        </span>
                      </div>
                      <div className="text-2xl font-bold tabular-nums">{card.projected}</div>
                      <div className="text-xs text-muted-foreground">
                        {t("scenarios.kpis.baselineLabel", { value: card.baseline })}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <ScenarioChart points={sim.monthly_comparison} brandColor={brandColor} />
            </>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("scenarios.saved.title")}</CardTitle>
          <CardDescription>{t("scenarios.saved.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {deleteError && <p className="text-sm text-destructive">{deleteError}</p>}
          {savedItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("scenarios.saved.empty")}</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {savedItems.map((sc) => {
                const canDelete =
                  user?.role_code === "admin" ||
                  (user?.id !== undefined && sc.created_by_id === user.id);
                return (
                  <div
                    key={sc.id}
                    ref={(el) => {
                      cardRefs.current[sc.id] = el;
                    }}
                    data-scenario-id={sc.id}
                    className={cn(
                      "flex min-w-0 flex-col justify-between rounded-lg border bg-background p-4 space-y-3 transition-shadow",
                      highlightedScenarioId === sc.id && "ring-2 ring-primary border-primary bg-primary/5"
                    )}
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h4 className="min-w-0 break-words font-semibold leading-snug">{sc.name}</h4>
                        <Badge variant={riskBadgeVariant(sc.breakeven_risk_level)} className="shrink-0">
                          {t(`scenarios.risk.${sc.breakeven_risk_level}`)}
                        </Badge>
                      </div>
                      {sc.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {sc.description}
                        </p>
                      )}
                      {sc.created_by_name && (
                        <p className="text-[11px] text-muted-foreground">
                          {t("scenarios.saved.ownerLabel", { owner: sc.created_by_name })}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-md bg-muted/40 p-2.5 text-xs">
                      <div>
                        <div className="text-muted-foreground">{t("scenarios.kpis.revenue")}</div>
                        <div className="font-semibold tabular-nums">
                          {t("scenarios.units.usdM", {
                            value: formatScenarioNumber(sc.projected_totals.revenue, locale, 1),
                          })}
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">{t("scenarios.kpis.netProfit")}</div>
                        <div className="font-semibold tabular-nums">
                          {t("scenarios.units.usdM", {
                            value: formatScenarioNumber(sc.projected_totals.net_profit, locale, 1),
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 px-2 text-xs sm:h-7"
                        onClick={() => handleLoadSaved(sc)}
                      >
                        {t("scenarios.saved.load")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={compareAId === sc.id ? "default" : "outline"}
                        className="h-8 px-2 text-xs sm:h-7"
                        onClick={() => setCompareAId(sc.id)}
                      >
                        {t("scenarios.saved.compareA")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={compareBId === sc.id ? "default" : "outline"}
                        className="h-8 px-2 text-xs sm:h-7"
                        onClick={() => setCompareBId(sc.id)}
                      >
                        {t("scenarios.saved.compareB")}
                      </Button>
                      {canDelete && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="ml-auto h-8 w-8 p-0 text-destructive hover:text-destructive sm:h-7 sm:w-7"
                          title={t("scenarios.saved.delete")}
                          aria-label={t("scenarios.saved.delete")}
                          onClick={() => deleteMutation.mutate(sc.id)}
                          disabled={deleteMutation.isPending}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ScenarioCompareTable scenarioA={scenarioA} scenarioB={scenarioB} />
    </div>
  );
}
