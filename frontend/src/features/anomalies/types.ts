export type SeverityLevel = "critical" | "high" | "medium" | "low";
export type AnomalyStatus = "open" | "investigating" | "mitigated" | "dismissed";

export interface AssignableAnalyst {
  id: number;
  full_name: string;
  email: string;
  role_code: string;
  department: string;
}

export interface AnomalyItem {
  id: number;
  company_id: number;
  company_name: string;
  company_ticker: string;
  financial_record_id: number | null;
  assigned_to_id: number | null;
  assigned_to_name: string | null;
  period_date: string;
  region: string;
  product_line: string;
  metric_name: string;
  actual_value: number;
  expected_value: number;
  anomaly_score: number;
  detection_method: string;
  severity: SeverityLevel;
  status: AnomalyStatus;
  title: string;
  summary: string;
  resolution_notes: string;
  detected_at: string;
  updated_at: string;
}

export interface AnomalyListResponse {
  items: AnomalyItem[];
  counts_by_severity: Record<SeverityLevel, number>;
  counts_by_status: Record<AnomalyStatus, number>;
  assignable_analysts: AssignableAnalyst[];
}

export interface AnomalyScanResponse {
  scanned_records: number;
  new_anomalies: number;
  total_open_anomalies: number;
}

export interface AnomalyUpdatePayload {
  status?: AnomalyStatus;
  assigned_to_id?: number | null;
  resolution_notes?: string;
}
