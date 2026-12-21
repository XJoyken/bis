import React, { useEffect, useState } from "react";
import { AlertTriangle, ShieldAlert, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import {
  formatMethodLabel,
  formatMetricLabel,
  formatMetricValue,
  formatProductLineLabel,
  formatRegionLabel,
} from "./formatters";
import type {
  AnomalyItem,
  AnomalyStatus,
  AnomalyUpdatePayload,
  AssignableAnalyst,
} from "./types";

interface TriageDialogProps {
  anomaly: AnomalyItem | null;
  analysts: AssignableAnalyst[];
  canEdit: boolean;
  isSaving: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSave: (anomalyId: number, payload: AnomalyUpdatePayload) => void;
}

const STATUS_OPTIONS: AnomalyStatus[] = ["open", "investigating", "mitigated", "dismissed"];

export function TriageDialog({
  anomaly,
  analysts,
  canEdit,
  isSaving,
  errorMessage,
  onClose,
  onSave,
}: TriageDialogProps) {
  const { locale, t } = useI18n();
  const [status, setStatus] = useState<AnomalyStatus>("open");
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  useEffect(() => {
    if (!anomaly) return;
    setStatus(anomaly.status);
    setAssigneeId(anomaly.assigned_to_id != null ? String(anomaly.assigned_to_id) : "");
    setNotes(anomaly.resolution_notes ?? "");
  }, [anomaly]);

  if (!anomaly) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    onSave(anomaly.id, {
      status,
      assigned_to_id: assigneeId ? Number(assigneeId) : null,
      resolution_notes: notes,
    });
  };

  const severityVariant =
    anomaly.severity === "critical"
      ? "destructive"
      : anomaly.severity === "high"
        ? "warning"
        : anomaly.severity === "medium"
          ? "secondary"
          : "outline";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="triage-dialog-title"
    >
      <div className="w-full max-w-xl rounded-xl border bg-card text-card-foreground shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b p-5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={severityVariant}>{t(`anomalies.severity.${anomaly.severity}`)}</Badge>
              <Badge variant="outline">{formatMethodLabel(t, anomaly.detection_method)}</Badge>
              <span className="text-xs text-muted-foreground">
                {anomaly.company_name} ({anomaly.company_ticker})
              </span>
            </div>
            <h2 id="triage-dialog-title" className="text-lg font-semibold leading-snug">
              {canEdit ? t("anomalies.triage.modalTitle") : t("anomalies.triage.inspectTitle")}
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label={t("common.actions.close")}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="rounded-lg border bg-muted/40 p-3.5 space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0">
                <div className="text-sm font-semibold">{anomaly.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{anomaly.summary}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t pt-2.5 text-xs sm:grid-cols-3">
              <div>
                <div className="text-muted-foreground">{t("anomalies.list.period")}</div>
                <div className="font-medium">{anomaly.period_date}</div>
              </div>
              <div>
                <div className="text-muted-foreground">{t("anomalies.list.region")}</div>
                <div className="font-medium">{formatRegionLabel(t, anomaly.region)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">{t("anomalies.list.productLine")}</div>
                <div className="font-medium">{formatProductLineLabel(t, anomaly.product_line)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">{t("anomalies.triage.metricContext")}</div>
                <div className="font-medium">{formatMetricLabel(t, anomaly.metric_name)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">{t("anomalies.list.actual")}</div>
                <div className="font-semibold text-destructive">
                  {formatMetricValue(anomaly.metric_name, anomaly.actual_value, locale)}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">{t("anomalies.list.expected")}</div>
                <div className="font-medium">
                  {formatMetricValue(anomaly.metric_name, anomaly.expected_value, locale)}
                </div>
              </div>
            </div>
          </div>

          {!canEdit && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t("anomalies.triage.readOnlyHint")}</span>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{t("anomalies.triage.statusLabel")}</span>
              <select
                value={status}
                disabled={!canEdit || isSaving}
                onChange={(e) => setStatus(e.target.value as AnomalyStatus)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm disabled:opacity-60"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {t(`anomalies.status.${opt}`)}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{t("anomalies.triage.assigneeLabel")}</span>
              <select
                value={assigneeId}
                disabled={!canEdit || isSaving}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm disabled:opacity-60"
              >
                <option value="">{t("anomalies.triage.unassignedOption")}</option>
                {analysts.map((analyst) => (
                  <option key={analyst.id} value={String(analyst.id)}>
                    {analyst.full_name} ({t(`common.roles.${analyst.role_code}`)})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">{t("anomalies.triage.notesLabel")}</span>
            <textarea
              rows={4}
              value={notes}
              disabled={!canEdit || isSaving}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("anomalies.triage.notesPlaceholder")}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            />
          </label>

          <div className="flex items-center justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              {t("anomalies.actions.cancel")}
            </Button>
            {canEdit && (
              <Button type="submit" disabled={isSaving}>
                {isSaving ? t("anomalies.actions.saving") : t("anomalies.actions.saveTriage")}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
