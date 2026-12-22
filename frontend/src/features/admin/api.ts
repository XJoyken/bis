import { apiRequest } from "@/lib/api";
import type {
  AdminAuditLog,
  AdminCompany,
  AdminCompanyPayload,
  AdminMacroIndicator,
  AdminMacroPayload,
  AdminRole,
  AdminThreshold,
  AdminThresholdCreatePayload,
  AdminThresholdUpdatePayload,
  AdminUser,
  AdminUserCreatePayload,
  AdminUserUpdatePayload,
  ResetDbResponse,
} from "./types";

// Roles
export const fetchAdminRoles = () => apiRequest<AdminRole[]>("/admin/roles");

// Users
export const fetchAdminUsers = () => apiRequest<AdminUser[]>("/admin/users");
export const createAdminUser = (payload: AdminUserCreatePayload) =>
  apiRequest<AdminUser>("/admin/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const updateAdminUser = (id: number, payload: AdminUserUpdatePayload) =>
  apiRequest<AdminUser>(`/admin/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
export const deleteAdminUser = (id: number) =>
  apiRequest<void>(`/admin/users/${id}`, { method: "DELETE" });

// Companies
export const fetchAdminCompanies = () => apiRequest<AdminCompany[]>("/admin/companies");
export const createAdminCompany = (payload: AdminCompanyPayload) =>
  apiRequest<AdminCompany>("/admin/companies", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const updateAdminCompany = (id: number, payload: AdminCompanyPayload) =>
  apiRequest<AdminCompany>(`/admin/companies/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
export const deleteAdminCompany = (id: number) =>
  apiRequest<void>(`/admin/companies/${id}`, { method: "DELETE" });

// Macro Indicators
export const fetchAdminMacro = (seriesCode?: string, limit = 80) => {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (seriesCode) {
    qs.set("series_code", seriesCode);
  }
  return apiRequest<AdminMacroIndicator[]>(`/admin/macro?${qs.toString()}`);
};
export const createAdminMacro = (payload: AdminMacroPayload) =>
  apiRequest<AdminMacroIndicator>("/admin/macro", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const updateAdminMacro = (id: number, payload: AdminMacroPayload) =>
  apiRequest<AdminMacroIndicator>(`/admin/macro/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
export const deleteAdminMacro = (id: number) =>
  apiRequest<void>(`/admin/macro/${id}`, { method: "DELETE" });

// Alert Thresholds
export const fetchAdminThresholds = () => apiRequest<AdminThreshold[]>("/admin/thresholds");
export const createAdminThreshold = (payload: AdminThresholdCreatePayload) =>
  apiRequest<AdminThreshold>("/admin/thresholds", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const updateAdminThreshold = (id: number, payload: AdminThresholdUpdatePayload) =>
  apiRequest<AdminThreshold>(`/admin/thresholds/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
export const deleteAdminThreshold = (thresholdId: number) =>
  apiRequest<void>(`/admin/thresholds/${thresholdId}`, { method: "DELETE" });

// Audit Logs & DB Reset
export const fetchAdminAuditLogs = (action?: string, limit = 50) => {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (action) {
    qs.set("action", action);
  }
  return apiRequest<AdminAuditLog[]>(`/admin/audit-logs?${qs.toString()}`);
};
export const resetDemoDb = () =>
  apiRequest<ResetDbResponse>("/admin/reset-demo-db", { method: "POST" });
