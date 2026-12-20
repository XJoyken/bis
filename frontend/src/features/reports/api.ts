import { ApiError, apiRequest, getStoredToken } from "@/lib/api";
import type {
  CsvImportResponse,
  ReportCreatePayload,
  ReportItem,
  ReportScenarioOption,
  ReportUpdatePayload,
} from "./types";

export async function fetchReports(companyId?: number | null): Promise<ReportItem[]> {
  const qs = companyId != null ? `?company_id=${companyId}` : "";
  return apiRequest<ReportItem[]>(`/reports${qs}`);
}

export async function fetchReportScenarios(companyId?: number | null): Promise<ReportScenarioOption[]> {
  const qs = companyId != null ? `?company_id=${companyId}` : "";
  return apiRequest<ReportScenarioOption[]>(`/reports/scenarios${qs}`);
}

export async function createReport(payload: ReportCreatePayload): Promise<ReportItem> {
  return apiRequest<ReportItem>("/reports", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateReport(reportId: number, payload: ReportUpdatePayload): Promise<ReportItem> {
  return apiRequest<ReportItem>(`/reports/${reportId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteReport(reportId: number): Promise<void> {
  return apiRequest<void>(`/reports/${reportId}`, {
    method: "DELETE",
  });
}

export async function uploadFinancialCsv(file: File): Promise<CsvImportResponse> {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest<CsvImportResponse>("/reports/import-csv", {
    method: "POST",
    body: formData,
  });
}

export async function exportReportFile(
  reportId: number,
  format: "md" | "html"
): Promise<{ openedWindow: boolean }> {
  const token = getStoredToken();
  const headers = new Headers();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`/api/v1/reports/${reportId}/export?format=${format}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload.detail) {
        detail = payload.detail;
      }
    } catch {
      // keep statusText fallback
    }
    throw new ApiError(response.status, detail);
  }

  const text = await response.text();

  if (format === "md") {
    const disposition = response.headers.get("Content-Disposition") ?? "";
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename = match ? match[1] : `stratos-report-${reportId}.md`;
    const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return { openedWindow: true };
  }

  const blob = new Blob([text], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return { openedWindow: Boolean(win) };
}
