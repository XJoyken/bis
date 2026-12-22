import React, { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ShieldAlert,
  UploadCloud,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { uploadFinancialCsv } from "./api";
import type { CsvImportResponse } from "./types";

const REQUIRED_COLUMNS = [
  "company_slug",
  "period_date",
  "region",
  "product_line",
  "revenue_actual",
  "revenue_plan",
  "cogs",
  "opex",
  "ebitda",
  "net_profit_actual",
  "net_profit_plan",
  "operating_cash_flow",
  "sales_volume",
  "market_share_pct",
] as const;

interface CsvImportPanelProps {
  canManage: boolean;
}

export function CsvImportPanel({ canManage }: CsvImportPanelProps) {
  const { selectedCompany } = useCompany();
  const { t } = useI18n();
  const queryClient = useQueryClient();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [result, setResult] = useState<CsvImportResponse | null>(null);

  const importMutation = useMutation({
    mutationFn: (file: File) => uploadFinancialCsv(file),
    onSuccess: (res) => {
      setLocalError(null);
      setResult(res);
      void queryClient.invalidateQueries({ queryKey: ["anomalies"] });
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => {
      const detail = err instanceof ApiError ? err.detail : t("common.apiErrors.unexpected");
      setLocalError(t("reports.csv.uploadError", { detail }));
    },
  });

  const handleSelectFile = (file: File | null) => {
    setLocalError(null);
    setResult(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setSelectedFile(null);
      setLocalError(t("reports.csv.onlyCsvHint"));
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (!canManage) return;
    const dropped = e.dataTransfer.files?.[0] ?? null;
    handleSelectFile(dropped);
  };

  const handleDownloadTemplate = () => {
    const slug = selectedCompany?.slug ?? "apex-dynamics";
    const header = REQUIRED_COLUMNS.join(",");
    const rows = [
      `${slug},2027-01-01,North America,Enterprise Cloud,15.4,15.0,4.8,4.3,6.3,4.5,4.3,5.4,855,35.4`,
      `${slug},2027-01-01,Europe,Analytics Suite,9.8,10.2,2.6,3.0,4.2,3.1,3.2,3.6,700,34.8`,
    ];
    const csvContent = `${header}\n${rows.join("\n")}\n`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stratos-financials-template-${slug}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (!canManage) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <div className="font-semibold">{t("reports.rbac.csvExecutiveTitle")}</div>
              <p className="mt-1 text-xs opacity-90">{t("reports.rbac.csvExecutiveBody")}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            {t("reports.csv.heading")}
          </CardTitle>
          <CardDescription>{t("reports.csv.description")}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={cn(
              "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-3.5 py-7 text-center transition-colors sm:px-6 sm:py-10",
              dragActive ? "border-primary bg-primary/5" : "border-border bg-muted/20"
            )}
          >
            <UploadCloud className="h-9 w-9 text-muted-foreground" />
            <div className="mt-3 text-sm font-semibold">{t("reports.csv.dropzoneTitle")}</div>
            <p className="mt-1 text-xs text-muted-foreground">{t("reports.csv.dropzoneHint")}</p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => handleSelectFile(e.target.files?.[0] ?? null)}
            />

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                {selectedFile ? t("reports.actions.changeFile") : t("reports.actions.chooseFile")}
              </Button>
              {selectedFile && (
                <Button
                  type="button"
                  size="sm"
                  disabled={importMutation.isPending}
                  onClick={() => importMutation.mutate(selectedFile)}
                >
                  <UploadCloud className="h-4 w-4" />
                  {importMutation.isPending ? t("reports.actions.uploading") : t("reports.actions.uploadCsv")}
                </Button>
              )}
            </div>

            {selectedFile && (
              <div className="mt-3 max-w-full truncate rounded-lg border bg-background px-3 py-1.5 text-xs font-medium">
                {t("reports.csv.selectedFile", {
                  name: selectedFile.name,
                  size: Math.max(1, Math.round(selectedFile.size / 1024)),
                })}
              </div>
            )}
          </div>

          {localError && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{localError}</span>
            </div>
          )}

          {result && (
            <div className="space-y-3 rounded-lg border bg-muted/25 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{t("reports.csv.resultHeading")}</h3>
                <Badge variant={result.rejected_rows > 0 ? "warning" : "success"}>
                  {result.rejected_rows === 0 ? (
                    <CheckCircle2 className="mr-1 h-3 w-3" />
                  ) : (
                    <AlertCircle className="mr-1 h-3 w-3" />
                  )}
                  {result.inserted + result.updated} / {result.inserted + result.updated + result.rejected_rows}
                </Badge>
              </div>

              <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3 sm:gap-3">
                <div className="rounded-md border bg-card p-2.5 text-center sm:p-3">
                  <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                    {result.inserted}
                  </div>
                  <div className="text-xs text-muted-foreground">{t("reports.csv.inserted")}</div>
                </div>
                <div className="rounded-md border bg-card p-2.5 text-center sm:p-3">
                  <div className="text-lg font-bold text-primary">{result.updated}</div>
                  <div className="text-xs text-muted-foreground">{t("reports.csv.updated")}</div>
                </div>
                <div className="rounded-md border bg-card p-2.5 text-center sm:p-3">
                  <div
                    className={cn(
                      "text-lg font-bold",
                      result.rejected_rows > 0 ? "text-destructive" : "text-muted-foreground"
                    )}
                  >
                    {result.rejected_rows}
                  </div>
                  <div className="text-xs text-muted-foreground">{t("reports.csv.rejected")}</div>
                </div>
              </div>

              {result.errors.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-destructive">
                    {t("reports.csv.errorsHeading")}
                  </div>
                  <ul className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-destructive/30 bg-background p-2.5 text-xs text-destructive">
                    {result.errors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  {t("reports.csv.noErrors")} {t("reports.csv.allValidHint")}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("reports.csv.requiredColumnsTitle")}</CardTitle>
          <CardDescription>{t("reports.csv.templateHelp")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleDownloadTemplate}
          >
            <Download className="h-4 w-4" />
            {t("reports.actions.downloadTemplate")}
          </Button>

          <div className="flex flex-wrap gap-1.5">
            {REQUIRED_COLUMNS.map((col) => (
              <code
                key={col}
                className="rounded border bg-muted/50 px-2 py-0.5 font-mono text-[11px] text-foreground"
              >
                {col}
              </code>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
