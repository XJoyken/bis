import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createReport,
  deleteReport,
  exportReportFile,
  fetchReports,
  fetchReportScenarios,
  updateReport,
} from "@/features/reports/api";
import { CsvImportPanel } from "@/features/reports/CsvImportPanel";
import { MarkdownPreview } from "@/features/reports/MarkdownPreview";
import type { ReportItem, ReportStatus } from "@/features/reports/types";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type ActiveTab = "reports" | "csv";
type EditorMode = "view" | "edit" | "create";

const REPORT_STATUSES: ReportStatus[] = ["draft", "published", "archived"];

export function ReportsPage() {
  const { user } = useAuth();
  const { companies, selectedCompanyId, selectedCompany, setSelectedCompanyId } = useCompany();
  const { locale, t } = useI18n();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const companyIdParam = searchParams.get("company_id");
  const reportIdParam = searchParams.get("report_id");
  const appliedCompanyParamRef = useRef<string | null>(null);
  const appliedReportParamRef = useRef<string | null>(null);
  const reportItemRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const detailCardRef = useRef<HTMLDivElement | null>(null);
  const listCardRef = useRef<HTMLDivElement | null>(null);

  const canManage = user?.role_code === "analyst" || user?.role_code === "admin";

  const [activeTab, setActiveTab] = useState<ActiveTab>("reports");
  const [selectedReportId, setSelectedReportId] = useState<number | null>(null);
  const [highlightedReportId, setHighlightedReportId] = useState<number | null>(null);
  const [editorMode, setEditorMode] = useState<EditorMode>("view");
  const [splitPreview, setSplitPreview] = useState(
    () => (typeof window !== "undefined" ? window.innerWidth >= 1024 : true)
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<"md" | "html" | null>(null);
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);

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

  // Editor form state
  const [formTitle, setFormTitle] = useState("");
  const [formSummary, setFormSummary] = useState("");
  const [formMarkdown, setFormMarkdown] = useState("");
  const [formStatus, setFormStatus] = useState<ReportStatus>("draft");
  const [formScenarioId, setFormScenarioId] = useState<string>("");

  const { data: reports = [], isLoading } = useQuery({
    queryKey: ["reports", selectedCompanyId, locale, user?.role_code],
    queryFn: () => fetchReports(selectedCompanyId, locale),
    enabled: selectedCompanyId !== null,
  });

  const { data: scenarios = [] } = useQuery({
    queryKey: ["report-scenarios", selectedCompanyId, locale],
    queryFn: () => fetchReportScenarios(selectedCompanyId, locale),
    enabled: selectedCompanyId !== null,
  });

  const selectedReport: ReportItem | null = useMemo(
    () => reports.find((r) => r.id === selectedReportId) ?? null,
    [reports, selectedReportId]
  );

  const canDeleteSelected = Boolean(
    selectedReport &&
      (user?.role_code === "admin" || selectedReport.author_id === user?.id)
  );

  useEffect(() => {
    if (editorMode === "create") return;
    if (reports.length === 0) {
      setSelectedReportId(null);
      return;
    }
    if (selectedReportId === null || !reports.some((r) => r.id === selectedReportId)) {
      setSelectedReportId(reports[0].id);
      setEditorMode("view");
      setConfirmDelete(false);
    }
  }, [reports, selectedReportId, editorMode]);

  useEffect(() => {
    if (!reportIdParam) {
      appliedReportParamRef.current = null;
      return;
    }
    if (appliedReportParamRef.current === reportIdParam) {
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
    const parsedReportId = Number(reportIdParam);
    if (!Number.isInteger(parsedReportId)) {
      return;
    }
    const target = reports.find((r) => r.id === parsedReportId);
    if (!target) {
      return;
    }
    appliedReportParamRef.current = reportIdParam;
    setActiveTab("reports");
    setSelectedReportId(target.id);
    setEditorMode("view");
    setConfirmDelete(false);
    setHighlightedReportId(target.id);
    window.requestAnimationFrame(() => {
      reportItemRefs.current[target.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [reportIdParam, companyIdParam, companies, selectedCompanyId, reports]);

  const populateFormFromReport = (report: ReportItem) => {
    setFormTitle(report.title);
    setFormSummary(report.executive_summary);
    setFormMarkdown(report.content_markdown);
    setFormStatus(report.status);
    setFormScenarioId(report.scenario_id != null ? String(report.scenario_id) : "");
  };

  const autoGenerateMutation = useMutation({
    mutationFn: () => {
      if (selectedCompanyId === null) {
        throw new Error("Missing company context");
      }
      const defaultScenarioId = scenarios.length > 0 ? scenarios[0].id : null;
      return createReport({
        company_id: selectedCompanyId,
        scenario_id: defaultScenarioId,
        status: "draft",
        auto_generate: true,
        locale,
      });
    },
    onSuccess: (created) => {
      setBanner({ kind: "success", text: t("reports.feedback.autoGenerated") });
      setActiveTab("reports");
      setSelectedReportId(created.id);
      setEditorMode("view");
      setConfirmDelete(false);
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
    onError: (err) => {
      const detail = err instanceof ApiError ? err.detail : String(err);
      setBanner({ kind: "error", text: t("reports.feedback.errorGeneric", { detail }) });
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (selectedCompanyId === null) {
        throw new Error("Missing company context");
      }
      const parsedScenarioId = formScenarioId ? Number(formScenarioId) : null;
      if (editorMode === "create") {
        return createReport({
          company_id: selectedCompanyId,
          scenario_id: parsedScenarioId,
          title: formTitle.trim(),
          executive_summary: formSummary.trim(),
          content_markdown: formMarkdown.trim(),
          status: formStatus,
          auto_generate: false,
        });
      }
      if (!selectedReport) {
        throw new Error("No report selected");
      }
      return updateReport(selectedReport.id, {
        title: formTitle.trim(),
        executive_summary: formSummary.trim(),
        content_markdown: formMarkdown.trim(),
        scenario_id: parsedScenarioId,
        status: formStatus,
      });
    },
    onSuccess: (saved) => {
      const msgKey = editorMode === "create" ? "reports.feedback.created" : "reports.feedback.updated";
      setBanner({ kind: "success", text: t(msgKey) });
      setSelectedReportId(saved.id);
      setEditorMode("view");
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
    onError: (err) => {
      const detail = err instanceof ApiError ? err.detail : String(err);
      setBanner({ kind: "error", text: t("reports.feedback.errorGeneric", { detail }) });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (reportId: number) => deleteReport(reportId),
    onSuccess: () => {
      setBanner({ kind: "success", text: t("reports.feedback.deleted") });
      setConfirmDelete(false);
      setSelectedReportId(null);
      setEditorMode("view");
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
    onError: (err) => {
      const detail = err instanceof ApiError ? err.detail : String(err);
      setBanner({ kind: "error", text: t("reports.feedback.errorGeneric", { detail }) });
    },
  });

  const scrollToDetailOnCompact = () => {
    if (window.innerWidth < 1280) {
      window.requestAnimationFrame(() => {
        detailCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

  const scrollToListOnCompact = () => {
    listCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleStartCreate = () => {
    setActiveTab("reports");
    setEditorMode("create");
    setConfirmDelete(false);
    setFormTitle("");
    setFormSummary("");
    setFormMarkdown("");
    setFormStatus("draft");
    setFormScenarioId("");
    scrollToDetailOnCompact();
  };

  const handleStartEdit = (report: ReportItem) => {
    populateFormFromReport(report);
    setEditorMode("edit");
    setConfirmDelete(false);
    scrollToDetailOnCompact();
  };

  const handleSave = () => {
    if (!formTitle.trim() || !formSummary.trim() || !formMarkdown.trim()) {
      setBanner({ kind: "error", text: t("reports.editor.validationRequired") });
      return;
    }
    saveMutation.mutate();
  };

  const handleExport = async (reportId: number, format: "md" | "html") => {
    setExportingFormat(format);
    try {
      const { openedWindow } = await exportReportFile(reportId, format, locale);
      if (format === "md") {
        setBanner({ kind: "success", text: t("reports.feedback.exportedMd") });
      } else if (openedWindow) {
        setBanner({ kind: "success", text: t("reports.feedback.exportedHtml") });
      } else {
        setBanner({ kind: "error", text: t("reports.feedback.popupBlocked") });
      }
    } catch (err) {
      const detail = err instanceof ApiError ? err.detail : String(err);
      setBanner({ kind: "error", text: t("reports.feedback.errorGeneric", { detail }) });
    } finally {
      setExportingFormat(null);
    }
  };

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(new Date(iso));

  const statusBadgeVariant = (status: ReportStatus) => {
    if (status === "published") return "success" as const;
    if (status === "draft") return "warning" as const;
    return "secondary" as const;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t("reports.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("reports.subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => autoGenerateMutation.mutate()}
                disabled={autoGenerateMutation.isPending || selectedCompanyId === null}
              >
                <Sparkles className="h-4 w-4" />
                {autoGenerateMutation.isPending
                  ? t("reports.actions.autoGenerating")
                  : t("reports.actions.autoGenerate")}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleStartCreate}>
                <Plus className="h-4 w-4" />
                {t("reports.actions.newReport")}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid w-full grid-cols-2 gap-1 rounded-lg border bg-card p-1 sm:inline-flex sm:w-auto">
        <button
          type="button"
          onClick={() => setActiveTab("reports")}
          className={cn(
            "inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-sm",
            activeTab === "reports"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <FileText className="h-4 w-4 shrink-0" />
          <span className="truncate">{t("reports.tabs.reports")}</span>
          <span className="shrink-0 rounded-full bg-background/20 px-1.5 text-xs">{reports.length}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("csv")}
          className={cn(
            "inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-sm",
            activeTab === "csv"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <FileSpreadsheet className="h-4 w-4 shrink-0" />
          <span className="truncate">{t("reports.tabs.csvImport")}</span>
        </button>
      </div>

      {!canManage && activeTab === "reports" && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <div className="font-semibold">{t("reports.rbac.executiveNoticeTitle")}</div>
            <p className="mt-0.5 text-xs opacity-90">{t("reports.rbac.executiveNoticeBody")}</p>
          </div>
        </div>
      )}

      {banner && (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm",
            banner.kind === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          )}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold underline-offset-2 hover:underline"
          >
            {t("common.actions.close")}
          </button>
        </div>
      )}

      {activeTab === "csv" ? (
        <CsvImportPanel canManage={canManage} />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div ref={listCardRef} className="min-w-0 xl:col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{t("reports.list.heading")}</CardTitle>
                <Badge variant="outline">{t("reports.list.countLabel", { count: reports.length })}</Badge>
              </div>
              {selectedCompany && (
                <CardDescription>
                  {selectedCompany.name} ({selectedCompany.ticker})
                </CardDescription>
              )}
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  {t("reports.list.loading")}
                </div>
              ) : reports.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center">
                  <div className="text-sm font-semibold">{t("reports.list.emptyTitle")}</div>
                  <p className="mt-1 text-xs text-muted-foreground">{t("reports.list.emptyBody")}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {reports.map((report) => {
                    const isSelected = editorMode !== "create" && selectedReportId === report.id;
                    return (
                      <button
                        key={report.id}
                        ref={(el) => {
                          reportItemRefs.current[report.id] = el;
                        }}
                        data-report-id={report.id}
                        type="button"
                        onClick={() => {
                          setSelectedReportId(report.id);
                          setHighlightedReportId(null);
                          setEditorMode("view");
                          setConfirmDelete(false);
                          scrollToDetailOnCompact();
                        }}
                        className={cn(
                          "w-full rounded-lg border p-3 text-left transition-colors",
                          isSelected
                            ? "border-primary bg-primary/5"
                            : "border-border bg-background hover:bg-muted/40",
                          highlightedReportId === report.id && "ring-2 ring-primary"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="line-clamp-2 text-sm font-semibold leading-snug">
                            {report.title}
                          </span>
                          <Badge variant={statusBadgeVariant(report.status)} className="shrink-0">
                            {t(`reports.status.${report.status}`)}
                          </Badge>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                          {report.executive_summary}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                          <span>{report.author_name ?? t("reports.list.unknownAuthor")}</span>
                          <span>
                            {t("reports.list.updatedAt")}: {formatDate(report.updated_at)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          </div>

          <div ref={detailCardRef} className="min-w-0 xl:col-span-8">
          <Card>
            {editorMode === "create" || editorMode === "edit" ? (
              <>
                <CardHeader className="space-y-3 border-b">
                  <div className="xl:hidden">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="-ml-2 h-8 px-2 text-xs text-muted-foreground"
                      onClick={scrollToListOnCompact}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      {t("reports.actions.backToList")}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <CardTitle>
                      {editorMode === "create"
                        ? t("reports.editor.createTitle")
                        : t("reports.editor.editTitle")}
                    </CardTitle>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSplitPreview((prev) => !prev)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {splitPreview ? t("reports.actions.edit") : t("reports.actions.splitView")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditorMode("view")}
                      >
                        {t("reports.actions.cancel")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleSave}
                        disabled={saveMutation.isPending}
                      >
                        {saveMutation.isPending ? t("reports.actions.saving") : t("reports.actions.save")}
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-5">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <label className="space-y-1.5 text-sm md:col-span-2">
                      <span className="font-medium">{t("reports.editor.titleLabel")}</span>
                      <Input
                        value={formTitle}
                        onChange={(e) => setFormTitle(e.target.value)}
                        placeholder={t("reports.editor.titlePlaceholder")}
                      />
                    </label>

                    <label className="space-y-1.5 text-sm">
                      <span className="font-medium">{t("reports.editor.statusLabel")}</span>
                      <select
                        value={formStatus}
                        onChange={(e) => setFormStatus(e.target.value as ReportStatus)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-1 text-base sm:h-9 sm:text-sm"
                      >
                        {REPORT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {t(`reports.status.${st}`)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1.5 text-sm">
                      <span className="font-medium">{t("reports.editor.scenarioLabel")}</span>
                      <select
                        value={formScenarioId}
                        onChange={(e) => setFormScenarioId(e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-1 text-base sm:h-9 sm:text-sm"
                      >
                        <option value="">{t("reports.editor.noScenarioOption")}</option>
                        {scenarios.map((sc) => (
                          <option key={sc.id} value={String(sc.id)}>
                            {sc.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1.5 text-sm md:col-span-2">
                      <span className="font-medium">{t("reports.editor.summaryLabel")}</span>
                      <textarea
                        rows={2}
                        value={formSummary}
                        onChange={(e) => setFormSummary(e.target.value)}
                        placeholder={t("reports.editor.summaryPlaceholder")}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-base shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                      />
                    </label>
                  </div>

                  <div className={cn("grid gap-4", splitPreview ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1")}>
                    <label className="space-y-1.5 text-sm">
                      <span className="font-medium">{t("reports.editor.markdownLabel")}</span>
                      <textarea
                        rows={15}
                        value={formMarkdown}
                        onChange={(e) => setFormMarkdown(e.target.value)}
                        placeholder={t("reports.editor.markdownPlaceholder")}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-base leading-relaxed shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-xs"
                      />
                    </label>

                    {splitPreview && (
                      <div className="space-y-1.5">
                        <div className="text-sm font-medium">{t("reports.editor.livePreview")}</div>
                        <div className="h-[348px] overflow-y-auto rounded-md border bg-muted/20 p-4">
                          <MarkdownPreview markdown={formMarkdown} />
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </>
            ) : selectedReport ? (
              <>
                <CardHeader className="border-b space-y-3">
                  <div className="xl:hidden">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="-ml-2 h-8 px-2 text-xs text-muted-foreground"
                      onClick={scrollToListOnCompact}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      {t("reports.actions.backToList")}
                    </Button>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={statusBadgeVariant(selectedReport.status)}>
                          {t(`reports.status.${selectedReport.status}`)}
                        </Badge>
                        <Badge variant="outline">
                          {selectedReport.company_name} ({selectedReport.company_ticker})
                        </Badge>
                        {selectedReport.scenario_name && (
                          <Badge variant="secondary">
                            {t("reports.list.linkedScenario")}: {selectedReport.scenario_name}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-xl leading-snug">{selectedReport.title}</CardTitle>
                      <CardDescription>
                        {t("reports.list.author")}:{" "}
                        {selectedReport.author_name ?? t("reports.list.unknownAuthor")} •{" "}
                        {t("reports.list.updatedAt")}: {formatDate(selectedReport.updated_at)}
                      </CardDescription>
                      {canManage && !canDeleteSelected && (
                        <p className="text-xs text-muted-foreground">
                          {t("reports.rbac.deleteAuthorOrAdminOnly")}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={exportingFormat !== null}
                        onClick={() => void handleExport(selectedReport.id, "md")}
                      >
                        <Download className="h-3.5 w-3.5" />
                        {exportingFormat === "md"
                          ? t("reports.actions.exporting")
                          : t("reports.actions.exportMd")}
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={exportingFormat !== null}
                        onClick={() => void handleExport(selectedReport.id, "html")}
                      >
                        <Printer className="h-3.5 w-3.5" />
                        {exportingFormat === "html"
                          ? t("reports.actions.exporting")
                          : t("reports.actions.exportHtml")}
                      </Button>

                      {canManage && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleStartEdit(selectedReport)}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            {t("reports.actions.edit")}
                          </Button>
                          {canDeleteSelected && confirmDelete ? (
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={deleteMutation.isPending}
                                onClick={() => deleteMutation.mutate(selectedReport.id)}
                              >
                                {deleteMutation.isPending
                                  ? t("reports.actions.deleting")
                                  : t("reports.actions.confirmDelete")}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setConfirmDelete(false)}
                              >
                                {t("reports.actions.cancel")}
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive disabled:opacity-40"
                              disabled={!canDeleteSelected}
                              onClick={() => setConfirmDelete(true)}
                              aria-label={
                                canDeleteSelected
                                  ? t("reports.actions.delete")
                                  : t("reports.rbac.deleteAuthorOrAdminOnly")
                              }
                              title={
                                canDeleteSelected
                                  ? t("reports.actions.delete")
                                  : t("reports.rbac.deleteAuthorOrAdminOnly")
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5 pt-5">
                  <div className="rounded-lg border-l-4 border-primary bg-muted/40 p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {t("reports.editor.summaryLabel")}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-foreground">
                      {selectedReport.executive_summary}
                    </p>
                  </div>

                  <div className="rounded-lg border bg-background p-3 sm:p-5">
                    <MarkdownPreview markdown={selectedReport.content_markdown} />
                  </div>
                </CardContent>
              </>
            ) : (
              <CardContent className="py-16 text-center">
                <FileText className="mx-auto h-10 w-10 text-muted-foreground/50" />
                <div className="mt-3 text-base font-semibold">{t("reports.editor.selectPromptTitle")}</div>
                <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                  {t("reports.editor.selectPromptBody")}
                </p>
              </CardContent>
            )}
          </Card>
          </div>
        </div>
      )}
    </div>
  );
}
