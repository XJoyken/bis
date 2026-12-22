import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Save, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createAdminMacro,
  createAdminThreshold,
  deleteAdminMacro,
  deleteAdminThreshold,
  fetchAdminCompanies,
  fetchAdminMacro,
  fetchAdminThresholds,
  updateAdminMacro,
  updateAdminThreshold,
} from "@/features/admin/api";
import type {
  AdminMacroIndicator,
  AdminMacroPayload,
  AdminThreshold,
  AdminThresholdCreatePayload,
} from "@/features/admin/types";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { AdminModal } from "./AdminModal";

const SERIES_OPTIONS = ["CPI_YOY", "FED_FUNDS", "GDP_GROWTH", "INDPRO"] as const;
const KNOWN_SERIES_KEYS = new Set<string>(SERIES_OPTIONS);

const METRIC_PRESET_OPTIONS = [
  "revenue_plan_miss_pct",
  "ebitda_margin_min_pct",
  "cash_flow_zscore",
  "market_share_drop_pct",
] as const;

const KNOWN_METRIC_KEYS = new Set<string>(METRIC_PRESET_OPTIONS);
const METRIC_KEY_REGEX = /^[a-z0-9_]{2,64}$/;

interface ThresholdFormState {
  company_id: string;
  metric_key: string;
  warn_value: string;
  critical_value: string;
}

const EMPTY_THRESHOLD_FORM: ThresholdFormState = {
  company_id: "",
  metric_key: "",
  warn_value: "10",
  critical_value: "20",
};

interface MacroFormState {
  period_date: string;
  series_code: string;
  indicator_name: string;
  value: string;
  unit: string;
  source: string;
}

const EMPTY_MACRO_FORM: MacroFormState = {
  period_date: "2027-01-01",
  series_code: "CPI_YOY",
  indicator_name: "",
  value: "2.2",
  unit: "%",
  source: "FRED",
};

export function MacroThresholdsTab() {
  const { t } = useI18n();
  const queryClient = useQueryClient();

  const [seriesFilter, setSeriesFilter] = useState<string>("");
  const [thresholdDrafts, setThresholdDrafts] = useState<
    Record<number, { warn: string; critical: string }>
  >({});
  const [thresholdFeedback, setThresholdFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [thresholdModalOpen, setThresholdModalOpen] = useState(false);
  const [thresholdForm, setThresholdForm] = useState<ThresholdFormState>(EMPTY_THRESHOLD_FORM);
  const [thresholdModalError, setThresholdModalError] = useState<string | null>(null);
  const [deletingThreshold, setDeletingThreshold] = useState<AdminThreshold | null>(null);

  const [macroModalMode, setMacroModalMode] = useState<"create" | "edit" | null>(null);
  const [editingMacro, setEditingMacro] = useState<AdminMacroIndicator | null>(null);
  const [deletingMacro, setDeletingMacro] = useState<AdminMacroIndicator | null>(null);
  const [macroForm, setMacroForm] = useState<MacroFormState>(EMPTY_MACRO_FORM);
  const [macroFeedback, setMacroFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const { data: thresholds = [], isLoading: loadingThresholds } = useQuery({
    queryKey: ["admin", "thresholds"],
    queryFn: fetchAdminThresholds,
  });

  const { data: companies = [] } = useQuery({
    queryKey: ["admin", "companies"],
    queryFn: fetchAdminCompanies,
  });

  const { data: macroRows = [], isLoading: loadingMacro } = useQuery({
    queryKey: ["admin", "macro", seriesFilter],
    queryFn: () => fetchAdminMacro(seriesFilter || undefined, 80),
  });

  useEffect(() => {
    setThresholdDrafts((prev) => {
      const next: Record<number, { warn: string; critical: string }> = {};
      for (const item of thresholds) {
        next[item.id] = prev[item.id] ?? {
          warn: String(item.warn_value),
          critical: String(item.critical_value),
        };
      }
      return next;
    });
  }, [thresholds]);

  const getMetricLabel = (metricKey: string) =>
    KNOWN_METRIC_KEYS.has(metricKey)
      ? t(`admin.macro.metricLabels.${metricKey}`)
      : metricKey;

  const getSeriesName = (seriesCode: string, fallbackName: string) =>
    KNOWN_SERIES_KEYS.has(seriesCode)
      ? t(`admin.macro.seriesNames.${seriesCode}`)
      : fallbackName;

  const invalidateThresholds = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "thresholds"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
  };

  const createThresholdMut = useMutation({
    mutationFn: (payload: AdminThresholdCreatePayload) => createAdminThreshold(payload),
    onSuccess: (created) => {
      invalidateThresholds();
      setThresholdModalOpen(false);
      setThresholdModalError(null);
      setThresholdFeedback({
        type: "success",
        message: t("admin.macro.thresholdCreated", {
          metric: getMetricLabel(created.metric_key),
        }),
      });
    },
    onError: (err) => {
      const message = err instanceof ApiError ? err.detail : t("admin.common.unexpectedError");
      setThresholdModalError(message);
    },
  });

  const updateThresholdMut = useMutation({
    mutationFn: ({ id, warn, critical }: { id: number; warn: number; critical: number }) =>
      updateAdminThreshold(id, { warn_value: warn, critical_value: critical }),
    onSuccess: (updated) => {
      invalidateThresholds();
      setThresholdDrafts((prev) => ({
        ...prev,
        [updated.id]: {
          warn: String(updated.warn_value),
          critical: String(updated.critical_value),
        },
      }));
      setThresholdFeedback({
        type: "success",
        message: t("admin.macro.thresholdSaved", {
          metric: getMetricLabel(updated.metric_key),
        }),
      });
    },
    onError: (err) => {
      setThresholdFeedback({
        type: "error",
        message: err instanceof ApiError ? err.detail : t("admin.common.unexpectedError"),
      });
    },
  });

  const deleteThresholdMut = useMutation({
    mutationFn: (id: number) => deleteAdminThreshold(id),
    onSuccess: () => {
      invalidateThresholds();
      setDeletingThreshold(null);
      setThresholdFeedback({
        type: "success",
        message: t("admin.macro.thresholdDeleted"),
      });
    },
    onError: (err) => {
      setDeletingThreshold(null);
      setThresholdFeedback({
        type: "error",
        message: err instanceof ApiError ? err.detail : t("admin.common.unexpectedError"),
      });
    },
  });

  const invalidateMacro = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "macro"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
  };

  const createMacroMut = useMutation({
    mutationFn: (payload: AdminMacroPayload) => createAdminMacro(payload),
    onSuccess: (created) => {
      invalidateMacro();
      setMacroModalMode(null);
      setMacroFeedback({
        type: "success",
        message: t("admin.macro.createdToast", { code: created.series_code }),
      });
    },
    onError: (err) => {
      setMacroFeedback({
        type: "error",
        message: err instanceof ApiError ? err.detail : t("admin.common.unexpectedError"),
      });
    },
  });

  const updateMacroMut = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: AdminMacroPayload }) =>
      updateAdminMacro(id, payload),
    onSuccess: (updated) => {
      invalidateMacro();
      setMacroModalMode(null);
      setEditingMacro(null);
      setMacroFeedback({
        type: "success",
        message: t("admin.macro.updatedToast", { code: updated.series_code }),
      });
    },
    onError: (err) => {
      setMacroFeedback({
        type: "error",
        message: err instanceof ApiError ? err.detail : t("admin.common.unexpectedError"),
      });
    },
  });

  const deleteMacroMut = useMutation({
    mutationFn: (id: number) => deleteAdminMacro(id),
    onSuccess: () => {
      invalidateMacro();
      setDeletingMacro(null);
      setMacroFeedback({ type: "success", message: t("admin.macro.deletedToast") });
    },
    onError: (err) => {
      setDeletingMacro(null);
      setMacroFeedback({
        type: "error",
        message: err instanceof ApiError ? err.detail : t("admin.common.unexpectedError"),
      });
    },
  });

  const openCreateThreshold = () => {
    setThresholdFeedback(null);
    setThresholdModalError(null);
    setThresholdForm(EMPTY_THRESHOLD_FORM);
    setThresholdModalOpen(true);
  };

  const handleSubmitThreshold = (e: React.FormEvent) => {
    e.preventDefault();
    setThresholdModalError(null);
    const normalizedKey = thresholdForm.metric_key.trim().toLowerCase();
    if (!METRIC_KEY_REGEX.test(normalizedKey)) {
      setThresholdModalError(t("admin.macro.thresholdInvalidMetricKey"));
      return;
    }
    const warnVal = Number(thresholdForm.warn_value);
    const critVal = Number(thresholdForm.critical_value);
    if (Number.isNaN(warnVal) || Number.isNaN(critVal)) {
      setThresholdModalError(t("admin.common.unexpectedError"));
      return;
    }
    const payload: AdminThresholdCreatePayload = {
      company_id: thresholdForm.company_id ? Number(thresholdForm.company_id) : null,
      metric_key: normalizedKey,
      warn_value: warnVal,
      critical_value: critVal,
    };
    createThresholdMut.mutate(payload);
  };

  const handleSaveThreshold = (row: AdminThreshold) => {
    setThresholdFeedback(null);
    const draft = thresholdDrafts[row.id];
    const warn = Number(draft?.warn ?? row.warn_value);
    const critical = Number(draft?.critical ?? row.critical_value);
    if (Number.isNaN(warn) || Number.isNaN(critical)) {
      setThresholdFeedback({ type: "error", message: t("admin.common.unexpectedError") });
      return;
    }
    updateThresholdMut.mutate({ id: row.id, warn, critical });
  };

  const openCreateMacro = () => {
    setMacroFeedback(null);
    setEditingMacro(null);
    setMacroForm(EMPTY_MACRO_FORM);
    setMacroModalMode("create");
  };

  const openEditMacro = (item: AdminMacroIndicator) => {
    setMacroFeedback(null);
    setEditingMacro(item);
    setMacroForm({
      period_date: item.period_date,
      series_code: item.series_code,
      indicator_name: item.indicator_name,
      value: String(item.value),
      unit: item.unit,
      source: item.source,
    });
    setMacroModalMode("edit");
  };

  const handleSubmitMacro = (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = Number(macroForm.value);
    if (Number.isNaN(numericVal)) {
      setMacroFeedback({ type: "error", message: t("admin.common.unexpectedError") });
      return;
    }
    const payload: AdminMacroPayload = {
      period_date: macroForm.period_date,
      series_code: macroForm.series_code.trim().toUpperCase(),
      indicator_name: macroForm.indicator_name.trim(),
      value: numericVal,
      unit: macroForm.unit.trim(),
      source: macroForm.source.trim(),
    };
    if (macroModalMode === "create") {
      createMacroMut.mutate(payload);
    } else if (macroModalMode === "edit" && editingMacro) {
      updateMacroMut.mutate({ id: editingMacro.id, payload });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{t("admin.macro.thresholdsTitle")}</CardTitle>
            <CardDescription>{t("admin.macro.thresholdsDescription")}</CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={openCreateThreshold}
            className="w-full sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            <span>{t("admin.macro.addThresholdButton")}</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {thresholdFeedback && (
            <div
              className={
                thresholdFeedback.type === "error"
                  ? "rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  : "rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
              }
            >
              {thresholdFeedback.message}
            </div>
          )}

          {loadingThresholds ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              {t("admin.common.loading")}
            </div>
          ) : thresholds.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              {t("admin.common.noRecords")}
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-md border md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">
                        {t("admin.macro.thresholdsColumns.metric")}
                      </th>
                      <th className="px-4 py-2.5 font-medium">
                        {t("admin.macro.thresholdsColumns.company")}
                      </th>
                      <th className="px-4 py-2.5 font-medium">
                        {t("admin.macro.thresholdsColumns.warn")}
                      </th>
                      <th className="px-4 py-2.5 font-medium">
                        {t("admin.macro.thresholdsColumns.critical")}
                      </th>
                      <th className="px-4 py-2.5 font-medium">
                        {t("admin.macro.thresholdsColumns.updatedBy")}
                      </th>
                      <th className="px-4 py-2.5 text-right font-medium">
                        {t("admin.common.actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {thresholds.map((row) => {
                      const draft = thresholdDrafts[row.id] ?? {
                        warn: String(row.warn_value),
                        critical: String(row.critical_value),
                      };
                      return (
                        <tr key={row.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3">
                            <div className="font-medium">{getMetricLabel(row.metric_key)}</div>
                            <div className="font-mono text-[11px] text-muted-foreground">
                              {row.metric_key}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {row.company_name ?? t("admin.macro.globalScope")}
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="number"
                              step="0.1"
                              aria-label={`${getMetricLabel(row.metric_key)} — ${t("admin.macro.thresholdsColumns.warn")}`}
                              value={draft.warn}
                              onChange={(e) =>
                                setThresholdDrafts((prev) => ({
                                  ...prev,
                                  [row.id]: { ...draft, warn: e.target.value },
                                }))
                              }
                              className="h-8 w-28"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="number"
                              step="0.1"
                              aria-label={`${getMetricLabel(row.metric_key)} — ${t("admin.macro.thresholdsColumns.critical")}`}
                              value={draft.critical}
                              onChange={(e) =>
                                setThresholdDrafts((prev) => ({
                                  ...prev,
                                  [row.id]: { ...draft, critical: e.target.value },
                                }))
                              }
                              className="h-8 w-28"
                            />
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {row.updated_by_email ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={updateThresholdMut.isPending}
                                onClick={() => handleSaveThreshold(row)}
                              >
                                <Save className="h-3.5 w-3.5" />
                                <span>{t("admin.common.save")}</span>
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={t("admin.common.delete")}
                                title={t("admin.common.delete")}
                                disabled={deleteThresholdMut.isPending}
                                onClick={() => setDeletingThreshold(row)}
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 md:hidden">
                {thresholds.map((row) => {
                  const draft = thresholdDrafts[row.id] ?? {
                    warn: String(row.warn_value),
                    critical: String(row.critical_value),
                  };
                  return (
                    <div
                      key={row.id}
                      className="space-y-3 rounded-lg border bg-card p-3.5 text-sm shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="break-words font-medium text-foreground">
                            {getMetricLabel(row.metric_key)}
                          </div>
                          <div className="break-all font-mono text-[11px] text-muted-foreground">
                            {row.metric_key}
                          </div>
                        </div>
                        <Badge variant="secondary" className="max-w-full shrink-0 truncate">
                          {row.company_name ?? t("admin.macro.globalScope")}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label
                            htmlFor={`mobile-threshold-warn-${row.id}`}
                            className="text-[11px] font-medium text-muted-foreground"
                          >
                            {t("admin.macro.thresholdsColumns.warn")}
                          </label>
                          <Input
                            id={`mobile-threshold-warn-${row.id}`}
                            type="number"
                            step="0.1"
                            value={draft.warn}
                            onChange={(e) =>
                              setThresholdDrafts((prev) => ({
                                ...prev,
                                [row.id]: { ...draft, warn: e.target.value },
                              }))
                            }
                            className="h-9 w-full"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor={`mobile-threshold-crit-${row.id}`}
                            className="text-[11px] font-medium text-muted-foreground"
                          >
                            {t("admin.macro.thresholdsColumns.critical")}
                          </label>
                          <Input
                            id={`mobile-threshold-crit-${row.id}`}
                            type="number"
                            step="0.1"
                            value={draft.critical}
                            onChange={(e) =>
                              setThresholdDrafts((prev) => ({
                                ...prev,
                                [row.id]: { ...draft, critical: e.target.value },
                              }))
                            }
                            className="h-9 w-full"
                          />
                        </div>
                      </div>

                      <div className="truncate text-xs text-muted-foreground">
                        {t("admin.macro.thresholdsColumns.updatedBy")}:{" "}
                        {row.updated_by_email ?? "—"}
                      </div>

                      <div className="flex items-center gap-2 border-t pt-2.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          disabled={updateThresholdMut.isPending}
                          onClick={() => handleSaveThreshold(row)}
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>{t("admin.common.save")}</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-label={t("admin.common.delete")}
                          title={t("admin.common.delete")}
                          disabled={deleteThresholdMut.isPending}
                          onClick={() => setDeletingThreshold(row)}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{t("admin.common.delete")}</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{t("admin.macro.indicatorsTitle")}</CardTitle>
            <CardDescription>{t("admin.macro.indicatorsDescription")}</CardDescription>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <select
              aria-label={t("admin.macro.filterSeries")}
              value={seriesFilter}
              onChange={(e) => setSeriesFilter(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-base sm:h-8 sm:w-auto sm:text-sm"
            >
              <option value="">{t("admin.macro.allSeries")}</option>
              {SERIES_OPTIONS.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              onClick={openCreateMacro}
              className="w-full sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              <span>{t("admin.macro.addButton")}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {macroFeedback && (
            <div
              className={
                macroFeedback.type === "error"
                  ? "rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  : "rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
              }
            >
              {macroFeedback.message}
            </div>
          )}

          {loadingMacro ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              {t("admin.common.loading")}
            </div>
          ) : macroRows.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              {t("admin.common.noRecords")}
            </div>
          ) : (
            <>
              <div className="hidden max-h-[420px] overflow-auto rounded-md border md:block">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 border-b bg-muted/90 text-xs text-muted-foreground backdrop-blur">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">{t("admin.macro.columns.period")}</th>
                      <th className="px-4 py-2.5 font-medium">{t("admin.macro.columns.series")}</th>
                      <th className="px-4 py-2.5 font-medium">{t("admin.macro.columns.name")}</th>
                      <th className="px-4 py-2.5 font-medium">{t("admin.macro.columns.value")}</th>
                      <th className="px-4 py-2.5 font-medium">{t("admin.macro.columns.source")}</th>
                      <th className="px-4 py-2.5 text-right font-medium">
                        {t("admin.common.actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {macroRows.map((row) => (
                      <tr key={row.id} className="hover:bg-muted/30">
                        <td className="px-4 py-2.5 font-mono text-xs">{row.period_date}</td>
                        <td className="px-4 py-2.5">
                          <Badge variant="outline">{row.series_code}</Badge>
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          {getSeriesName(row.series_code, row.indicator_name)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                          {row.value} {row.unit}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{row.source}</td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEditMacro(row)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setDeletingMacro(row)}
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="max-h-[420px] space-y-2.5 overflow-y-auto md:hidden">
                {macroRows.map((row) => (
                  <div
                    key={row.id}
                    className="space-y-2.5 rounded-lg border bg-card p-3 text-sm shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{row.series_code}</Badge>
                        <span className="font-mono text-xs text-muted-foreground">
                          {row.period_date}
                        </span>
                      </div>
                      <span className="font-mono text-sm font-semibold text-foreground">
                        {row.value} {row.unit}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <div className="break-words text-xs font-medium text-foreground">
                        {getSeriesName(row.series_code, row.indicator_name)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {t("admin.macro.columns.source")}: {row.source}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 border-t pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => openEditMacro(row)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>{t("admin.common.edit")}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={t("admin.common.delete")}
                        title={t("admin.common.delete")}
                        onClick={() => setDeletingMacro(row)}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t("admin.common.delete")}</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <AdminModal
        open={thresholdModalOpen}
        title={t("admin.macro.createThresholdTitle")}
        onClose={() => {
          setThresholdModalOpen(false);
          setThresholdModalError(null);
        }}
      >
        <form onSubmit={handleSubmitThreshold} className="space-y-4">
          {thresholdModalError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {thresholdModalError}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="threshold-scope" className="text-xs font-medium text-muted-foreground">
              {t("admin.macro.thresholdFields.companyScope")}
            </label>
            <select
              id="threshold-scope"
              value={thresholdForm.company_id}
              onChange={(e) =>
                setThresholdForm((f) => ({ ...f, company_id: e.target.value }))
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring sm:text-sm"
            >
              <option value="">{t("admin.macro.globalScope")}</option>
              {companies.map((company) => (
                <option key={company.id} value={String(company.id)}>
                  {company.name} ({company.ticker})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="threshold-metric-key"
              className="text-xs font-medium text-muted-foreground"
            >
              {t("admin.macro.thresholdFields.metricKey")}
            </label>
            <Input
              id="threshold-metric-key"
              list="threshold-metric-presets"
              required
              minLength={2}
              maxLength={64}
              pattern="^[a-z0-9_]{2,64}$"
              value={thresholdForm.metric_key}
              onChange={(e) =>
                setThresholdForm((f) => ({ ...f, metric_key: e.target.value.toLowerCase() }))
              }
              placeholder={t("admin.macro.thresholdFields.metricKeyPlaceholder")}
            />
            <datalist id="threshold-metric-presets">
              {METRIC_PRESET_OPTIONS.map((key) => (
                <option key={key} value={key}>
                  {getMetricLabel(key)}
                </option>
              ))}
            </datalist>
            <div className="space-y-1 pt-1">
              <span className="text-[11px] text-muted-foreground">
                {t("admin.macro.thresholdFields.metricPresets")}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {METRIC_PRESET_OPTIONS.map((key) => (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={thresholdForm.metric_key === key ? "default" : "outline"}
                    className="h-auto max-w-full whitespace-normal px-2 py-1 text-left text-[11px]"
                    onClick={() => setThresholdForm((f) => ({ ...f, metric_key: key }))}
                  >
                    {getMetricLabel(key)}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="threshold-warn" className="text-xs font-medium text-muted-foreground">
                {t("admin.macro.thresholdFields.warnValue")}
              </label>
              <Input
                id="threshold-warn"
                type="number"
                step="0.1"
                required
                value={thresholdForm.warn_value}
                onChange={(e) => setThresholdForm((f) => ({ ...f, warn_value: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="threshold-critical"
                className="text-xs font-medium text-muted-foreground"
              >
                {t("admin.macro.thresholdFields.criticalValue")}
              </label>
              <Input
                id="threshold-critical"
                type="number"
                step="0.1"
                required
                value={thresholdForm.critical_value}
                onChange={(e) =>
                  setThresholdForm((f) => ({ ...f, critical_value: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setThresholdModalOpen(false);
                setThresholdModalError(null);
              }}
            >
              {t("admin.common.cancel")}
            </Button>
            <Button type="submit" disabled={createThresholdMut.isPending}>
              {createThresholdMut.isPending ? t("admin.common.saving") : t("admin.common.create")}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={deletingThreshold !== null}
        title={t("admin.macro.deleteThresholdTitle")}
        onClose={() => setDeletingThreshold(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("admin.macro.deleteThresholdConfirm", {
              metric: deletingThreshold ? getMetricLabel(deletingThreshold.metric_key) : "",
              scope: deletingThreshold?.company_name ?? t("admin.macro.globalScope"),
            })}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDeletingThreshold(null)}>
              {t("admin.common.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteThresholdMut.isPending}
              onClick={() => deletingThreshold && deleteThresholdMut.mutate(deletingThreshold.id)}
            >
              {t("admin.common.confirmDelete")}
            </Button>
          </div>
        </div>
      </AdminModal>

      <AdminModal
        open={macroModalMode !== null}
        title={
          macroModalMode === "create"
            ? t("admin.macro.createTitle")
            : t("admin.macro.editTitle")
        }
        onClose={() => setMacroModalMode(null)}
      >
        <form onSubmit={handleSubmitMacro} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="macro-date" className="text-xs font-medium text-muted-foreground">
                {t("admin.macro.fields.periodDate")}
              </label>
              <Input
                id="macro-date"
                type="date"
                required
                value={macroForm.period_date}
                onChange={(e) => setMacroForm((f) => ({ ...f, period_date: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="macro-code" className="text-xs font-medium text-muted-foreground">
                {t("admin.macro.fields.seriesCode")}
              </label>
              <Input
                id="macro-code"
                required
                value={macroForm.series_code}
                onChange={(e) =>
                  setMacroForm((f) => ({ ...f, series_code: e.target.value.toUpperCase() }))
                }
                placeholder={t("admin.macro.fields.seriesCodePlaceholder")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="macro-name" className="text-xs font-medium text-muted-foreground">
              {t("admin.macro.fields.indicatorName")}
            </label>
            <Input
              id="macro-name"
              required
              value={macroForm.indicator_name}
              onChange={(e) => setMacroForm((f) => ({ ...f, indicator_name: e.target.value }))}
              placeholder={t("admin.macro.fields.indicatorNamePlaceholder")}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="macro-val" className="text-xs font-medium text-muted-foreground">
                {t("admin.macro.fields.value")}
              </label>
              <Input
                id="macro-val"
                type="number"
                step="0.01"
                required
                value={macroForm.value}
                onChange={(e) => setMacroForm((f) => ({ ...f, value: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="macro-unit" className="text-xs font-medium text-muted-foreground">
                {t("admin.macro.fields.unit")}
              </label>
              <Input
                id="macro-unit"
                required
                value={macroForm.unit}
                onChange={(e) => setMacroForm((f) => ({ ...f, unit: e.target.value }))}
                placeholder={t("admin.macro.fields.unitPlaceholder")}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="macro-source" className="text-xs font-medium text-muted-foreground">
                {t("admin.macro.fields.source")}
              </label>
              <Input
                id="macro-source"
                required
                value={macroForm.source}
                onChange={(e) => setMacroForm((f) => ({ ...f, source: e.target.value }))}
                placeholder={t("admin.macro.fields.sourcePlaceholder")}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setMacroModalMode(null)}>
              {t("admin.common.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={createMacroMut.isPending || updateMacroMut.isPending}
            >
              {createMacroMut.isPending || updateMacroMut.isPending
                ? t("admin.common.saving")
                : macroModalMode === "create"
                  ? t("admin.common.create")
                  : t("admin.common.save")}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={deletingMacro !== null}
        title={t("admin.macro.deleteTitle")}
        onClose={() => setDeletingMacro(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("admin.macro.deleteConfirm", {
              code: deletingMacro?.series_code ?? "",
              date: deletingMacro?.period_date ?? "",
            })}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDeletingMacro(null)}>
              {t("admin.common.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMacroMut.isPending}
              onClick={() => deletingMacro && deleteMacroMut.mutate(deletingMacro.id)}
            >
              {t("admin.common.confirmDelete")}
            </Button>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
