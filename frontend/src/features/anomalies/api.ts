import { apiRequest } from "@/lib/api";
import type { Locale } from "@/lib/i18n";
import type {
  AnomalyItem,
  AnomalyListResponse,
  AnomalyScanResponse,
  AnomalyStatus,
  AnomalyUpdatePayload,
  SeverityLevel,
} from "./types";

export interface ListAnomaliesParams {
  companyId?: number | null;
  severity?: SeverityLevel | "";
  status?: AnomalyStatus | "";
  locale?: Locale;
}

export async function fetchAnomalies(params: ListAnomaliesParams): Promise<AnomalyListResponse> {
  const qs = new URLSearchParams();
  if (params.companyId != null) {
    qs.set("company_id", String(params.companyId));
  }
  if (params.severity) {
    qs.set("severity", params.severity);
  }
  if (params.status) {
    qs.set("status", params.status);
  }
  if (params.locale) {
    qs.set("locale", params.locale);
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiRequest<AnomalyListResponse>(`/anomalies${suffix}`);
}

export async function runAnomalyScan(companyId?: number | null): Promise<AnomalyScanResponse> {
  return apiRequest<AnomalyScanResponse>("/anomalies/scan", {
    method: "POST",
    body: JSON.stringify({ company_id: companyId ?? null }),
  });
}

export async function updateAnomalyTriage(
  anomalyId: number,
  payload: AnomalyUpdatePayload,
  locale?: Locale
): Promise<AnomalyItem> {
  const suffix = locale ? `?locale=${encodeURIComponent(locale)}` : "";
  return apiRequest<AnomalyItem>(`/anomalies/${anomalyId}${suffix}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
