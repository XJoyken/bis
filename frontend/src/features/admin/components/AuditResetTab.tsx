import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DatabaseBackup, RefreshCw, RotateCcw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchAdminAuditLogs, resetDemoDb } from "@/features/admin/api";
import type { ResetDbCounts } from "@/features/admin/types";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { AdminModal } from "./AdminModal";

const AUDIT_ACTIONS = [
  "SYSTEM_SEED",
  "DB_RESET",
  "USER_CREATE",
  "USER_UPDATE",
  "USER_DELETE",
  "COMPANY_CRUD",
  "MACRO_CREATE",
  "MACRO_UPDATE",
  "MACRO_DELETE",
  "THRESHOLD_UPDATE",
] as const;

const RESET_COUNT_KEYS: Array<keyof ResetDbCounts> = [
  "users",
  "companies",
  "financial_records",
  "macro_indicators",
  "anomalies",
  "scenarios",
  "reports",
];

function summarizeDetails(details: Record<string, unknown>): string {
  const entries = Object.entries(details);
  if (entries.length === 0) return "—";
  return entries
    .slice(0, 4)
    .map(([key, val]) => `${key}: ${typeof val === "object" ? JSON.stringify(val) : String(val)}`)
    .join(" · ");
}

export function AuditResetTab() {
  const { locale, t } = useI18n();
  const queryClient = useQueryClient();

  const [actionFilter, setActionFilter] = useState<string>("");
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [lastResetCounts, setLastResetCounts] = useState<ResetDbCounts | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

  const {
    data: logs = [],
    isLoading,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["admin", "audit-logs", actionFilter],
    queryFn: () => fetchAdminAuditLogs(actionFilter || undefined, 60),
  });

  const resetMut = useMutation({
    mutationFn: resetDemoDb,
    onSuccess: (res) => {
      setConfirmResetOpen(false);
      setResetError(null);
      setLastResetCounts(res.counts);
      void queryClient.invalidateQueries({ queryKey: ["companies"] });
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      void queryClient.invalidateQueries({ queryKey: ["global-search"] });
    },
    onError: (err) => {
      setConfirmResetOpen(false);
      setResetError(
        err instanceof ApiError ? err.detail : t("admin.common.unexpectedError")
      );
    },
  });

  const formatTimestamp = (iso: string) => {
    const dt = new Date(iso.endsWith("Z") ? iso : `${iso}Z`);
    if (Number.isNaN(dt.getTime())) return iso;
    return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
      dateStyle: "short",
      timeStyle: "medium",
    }).format(dt);
  };

  return (
    <div className="space-y-6">
      <Card className="border-amber-500/40">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <DatabaseBackup className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              <CardTitle>{t("admin.audit.resetTitle")}</CardTitle>
            </div>
            <CardDescription>{t("admin.audit.resetDescription")}</CardDescription>
          </div>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={resetMut.isPending}
            onClick={() => setConfirmResetOpen(true)}
            className="w-full shrink-0 sm:w-auto"
          >
            <RotateCcw className="h-4 w-4" />
            <span>
              {resetMut.isPending
                ? t("admin.audit.resetting")
                : t("admin.audit.resetButton")}
            </span>
          </Button>
        </CardHeader>

        {(lastResetCounts || resetError) && (
          <CardContent className="space-y-3">
            {resetError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {resetError}
              </div>
            )}

            {lastResetCounts && (
              <div className="space-y-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {t("admin.audit.resetSuccess")}
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                  {RESET_COUNT_KEYS.map((key) => (
                    <div
                      key={key}
                      className="rounded-md border bg-background px-3 py-2 text-center"
                    >
                      <div className="text-lg font-bold tabular-nums">
                        {lastResetCounts[key].toLocaleString(locale === "ru" ? "ru-RU" : "en-US")}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {t(`admin.audit.counts.${key}`)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{t("admin.audit.logTitle")}</CardTitle>
            <CardDescription>{t("admin.audit.logDescription")}</CardDescription>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <select
              aria-label={t("admin.audit.filterAction")}
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-base sm:h-8 sm:w-auto sm:text-xs"
            >
              <option value="">{t("admin.audit.allActions")}</option>
              {AUDIT_ACTIONS.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isFetching}
              onClick={() => void refetch()}
              className="w-full sm:w-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t("admin.audit.refresh")}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("admin.common.loading")}
            </div>
          ) : logs.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("admin.common.noRecords")}
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-md border md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">
                        {t("admin.audit.columns.timestamp")}
                      </th>
                      <th className="px-4 py-2.5 font-medium">{t("admin.audit.columns.action")}</th>
                      <th className="px-4 py-2.5 font-medium">{t("admin.audit.columns.actor")}</th>
                      <th className="px-4 py-2.5 font-medium">{t("admin.audit.columns.entity")}</th>
                      <th className="px-4 py-2.5 font-medium">{t("admin.audit.columns.details")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {logs.map((entry) => (
                      <tr key={entry.id} className="hover:bg-muted/30">
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-muted-foreground">
                          {formatTimestamp(entry.created_at)}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge
                            variant={
                              entry.action === "DB_RESET"
                                ? "destructive"
                                : entry.action.endsWith("DELETE")
                                  ? "warning"
                                  : "secondary"
                            }
                          >
                            {entry.action}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          {entry.actor_email ? (
                            <div>
                              <div className="font-medium text-foreground">
                                {entry.actor_name ?? entry.actor_email}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {entry.actor_email}
                              </div>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">
                              {t("admin.audit.systemActor")}
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-muted-foreground">
                          {entry.entity_type}
                          {entry.entity_id ? ` #${entry.entity_id}` : ""}
                        </td>
                        <td className="max-w-md truncate px-4 py-2.5 text-xs text-muted-foreground">
                          {summarizeDetails(entry.details)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2.5 md:hidden">
                {logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="space-y-2 rounded-lg border bg-card p-3 text-xs shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge
                        variant={
                          entry.action === "DB_RESET"
                            ? "destructive"
                            : entry.action.endsWith("DELETE")
                              ? "warning"
                              : "secondary"
                        }
                      >
                        {entry.action}
                      </Badge>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {formatTimestamp(entry.created_at)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="min-w-0">
                        {entry.actor_email ? (
                          <div>
                            <div className="break-words font-medium text-foreground">
                              {entry.actor_name ?? entry.actor_email}
                            </div>
                            <div className="break-all text-[11px] text-muted-foreground">
                              {entry.actor_email}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">
                            {t("admin.audit.systemActor")}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {entry.entity_type}
                        {entry.entity_id ? ` #${entry.entity_id}` : ""}
                      </span>
                    </div>

                    <div className="break-words border-t pt-2 text-[11px] text-muted-foreground">
                      {summarizeDetails(entry.details)}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <AdminModal
        open={confirmResetOpen}
        title={t("admin.audit.resetModalTitle")}
        onClose={() => setConfirmResetOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t("admin.audit.resetModalBody")}</p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmResetOpen(false)}
            >
              {t("admin.common.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={resetMut.isPending}
              onClick={() => resetMut.mutate()}
            >
              {resetMut.isPending
                ? t("admin.audit.resetting")
                : t("admin.audit.resetModalConfirm")}
            </Button>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
