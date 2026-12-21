export type ReportStatus = "draft" | "published" | "archived";

export interface ReportScenarioOption {
  id: number;
  company_id: number;
  name: string;
  horizon_months: number;
  breakeven_risk_level: string;
}

export interface ReportItem {
  id: number;
  company_id: number;
  company_name: string;
  company_ticker: string;
  scenario_id: number | null;
  scenario_name: string | null;
  author_id: number | null;
  author_name: string | null;
  title: string;
  executive_summary: string;
  content_markdown: string;
  status: ReportStatus;
  created_at: string;
  updated_at: string;
}

export interface ReportCreatePayload {
  company_id: number;
  scenario_id?: number | null;
  title?: string;
  executive_summary?: string;
  content_markdown?: string;
  status?: ReportStatus;
  auto_generate?: boolean;
  locale?: "en" | "ru";
}

export interface ReportUpdatePayload {
  title?: string;
  executive_summary?: string;
  content_markdown?: string;
  scenario_id?: number | null;
  status?: ReportStatus;
}

export interface CsvImportResponse {
  inserted: number;
  updated: number;
  rejected_rows: number;
  errors: string[];
}
