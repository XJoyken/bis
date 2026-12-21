import type { RoleCode } from "@/lib/auth-context";
import type { Locale } from "@/lib/i18n";

export interface AdminRole {
  id: number;
  code: RoleCode;
  name: string;
  description: string;
}

export interface AdminUser {
  id: number;
  email: string;
  full_name: string;
  department: string;
  preferred_locale: Locale;
  role_id: number;
  role_code: RoleCode;
  role_name: string;
  is_active: boolean;
  created_at: string;
}

export interface AdminUserCreatePayload {
  email: string;
  password: string;
  full_name: string;
  department: string;
  role_code: RoleCode;
  preferred_locale: Locale;
  is_active: boolean;
}

export interface AdminUserUpdatePayload {
  full_name?: string;
  department?: string;
  role_code?: RoleCode;
  preferred_locale?: Locale;
  is_active?: boolean;
  password?: string;
}

export interface AdminCompany {
  id: number;
  slug: string;
  name: string;
  ticker: string;
  sector: string;
  headquarters: string;
  is_primary: boolean;
  brand_color: string;
  created_at: string;
}

export interface AdminCompanyPayload {
  slug?: string;
  name: string;
  ticker: string;
  sector: string;
  headquarters: string;
  is_primary: boolean;
  brand_color: string;
}

export interface AdminMacroIndicator {
  id: number;
  period_date: string;
  series_code: string;
  indicator_name: string;
  value: number;
  unit: string;
  source: string;
}

export interface AdminMacroPayload {
  period_date: string;
  series_code: string;
  indicator_name: string;
  value: number;
  unit: string;
  source: string;
}

export interface AdminThreshold {
  id: number;
  company_id: number | null;
  company_name: string | null;
  metric_key: string;
  warn_value: number;
  critical_value: number;
  updated_by_email: string | null;
  updated_at: string;
}

export interface AdminThresholdCreatePayload {
  company_id: number | null;
  metric_key: string;
  warn_value: number;
  critical_value: number;
}

export interface AdminThresholdUpdatePayload {
  warn_value: number;
  critical_value: number;
}

export interface AdminAuditLog {
  id: number;
  actor_id: number | null;
  actor_email: string | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface ResetDbCounts {
  roles: number;
  users: number;
  companies: number;
  financial_records: number;
  macro_indicators: number;
  alert_thresholds: number;
  anomalies: number;
  scenarios: number;
  reports: number;
}

export interface ResetDbResponse {
  status: string;
  counts: ResetDbCounts;
}
