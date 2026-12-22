import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createAdminUser,
  deleteAdminUser,
  fetchAdminRoles,
  fetchAdminUsers,
  updateAdminUser,
} from "@/features/admin/api";
import type {
  AdminUser,
  AdminUserCreatePayload,
  AdminUserUpdatePayload,
} from "@/features/admin/types";
import { ApiError } from "@/lib/api";
import { type RoleCode, useAuth } from "@/lib/auth-context";
import { type Locale, useI18n } from "@/lib/i18n";
import { AdminModal } from "./AdminModal";

interface UserFormState {
  email: string;
  full_name: string;
  department: string;
  role_code: RoleCode;
  preferred_locale: Locale;
  password: string;
  is_active: boolean;
}

const EMPTY_FORM: UserFormState = {
  email: "",
  full_name: "",
  department: "",
  role_code: "analyst",
  preferred_locale: "en",
  password: "",
  is_active: true,
};

export function UsersTab() {
  const { user: currentUser } = useAuth();
  const { t } = useI18n();
  const queryClient = useQueryClient();

  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [deletingUser, setDeletingUser] = useState<AdminUser | null>(null);
  const [form, setForm] = useState<UserFormState>(EMPTY_FORM);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: fetchAdminUsers,
  });

  const { data: roles = [] } = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: fetchAdminRoles,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
  };

  const createMut = useMutation({
    mutationFn: (payload: AdminUserCreatePayload) => createAdminUser(payload),
    onSuccess: (created) => {
      invalidate();
      setModalMode(null);
      setFeedback({
        type: "success",
        message: t("admin.users.createdToast", { email: created.email }),
      });
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        message: err instanceof ApiError ? err.detail : t("admin.common.unexpectedError"),
      });
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: AdminUserUpdatePayload }) =>
      updateAdminUser(id, payload),
    onSuccess: (updated) => {
      invalidate();
      setModalMode(null);
      setEditingUser(null);
      setFeedback({
        type: "success",
        message: t("admin.users.updatedToast", { email: updated.email }),
      });
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        message: err instanceof ApiError ? err.detail : t("admin.common.unexpectedError"),
      });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => deleteAdminUser(id),
    onSuccess: () => {
      invalidate();
      setDeletingUser(null);
      setFeedback({ type: "success", message: t("admin.users.deletedToast") });
    },
    onError: (err) => {
      setDeletingUser(null);
      setFeedback({
        type: "error",
        message: err instanceof ApiError ? err.detail : t("admin.common.unexpectedError"),
      });
    },
  });

  const openCreate = () => {
    setFeedback(null);
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setModalMode("create");
  };

  const openEdit = (target: AdminUser) => {
    setFeedback(null);
    setEditingUser(target);
    setForm({
      email: target.email,
      full_name: target.full_name,
      department: target.department,
      role_code: target.role_code,
      preferred_locale: target.preferred_locale === "ru" ? "ru" : "en",
      password: "",
      is_active: target.is_active,
    });
    setModalMode("edit");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (modalMode === "create") {
      createMut.mutate({
        email: form.email.trim(),
        password: form.password,
        full_name: form.full_name.trim(),
        department: form.department.trim(),
        role_code: form.role_code,
        preferred_locale: form.preferred_locale,
        is_active: form.is_active,
      });
    } else if (modalMode === "edit" && editingUser) {
      const payload: AdminUserUpdatePayload = {
        full_name: form.full_name.trim(),
        department: form.department.trim(),
        role_code: form.role_code,
        preferred_locale: form.preferred_locale,
        is_active: form.is_active,
      };
      if (form.password.trim()) {
        payload.password = form.password;
      }
      updateMut.mutate({ id: editingUser.id, payload });
    }
  };

  const isSelfEditing = modalMode === "edit" && editingUser?.id === currentUser?.id;
  const isSubmitting = createMut.isPending || updateMut.isPending;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>{t("admin.users.title")}</CardTitle>
          <CardDescription>{t("admin.users.description")}</CardDescription>
        </div>
        <Button type="button" size="sm" onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          <span>{t("admin.users.addButton")}</span>
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {feedback && (
          <div
            className={
              feedback.type === "error"
                ? "rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                : "rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
            }
          >
            {feedback.message}
          </div>
        )}

        {isLoading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            {t("admin.common.loading")}
          </div>
        ) : users.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            {t("admin.common.noRecords")}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-md border md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">{t("admin.users.columns.user")}</th>
                    <th className="px-4 py-2.5 font-medium">{t("admin.users.columns.department")}</th>
                    <th className="px-4 py-2.5 font-medium">{t("admin.users.columns.role")}</th>
                    <th className="px-4 py-2.5 font-medium">{t("admin.users.columns.locale")}</th>
                    <th className="px-4 py-2.5 font-medium">{t("admin.users.columns.status")}</th>
                    <th className="px-4 py-2.5 text-right font-medium">{t("admin.common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {users.map((row) => {
                    const isSelf = row.id === currentUser?.id;
                    const roleVariant =
                      row.role_code === "admin"
                        ? "destructive"
                        : row.role_code === "analyst"
                          ? "warning"
                          : "default";

                    return (
                      <tr key={row.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground">{row.full_name}</div>
                          <div className="text-xs text-muted-foreground">{row.email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">{row.department}</td>
                        <td className="px-4 py-3">
                          <Badge variant={roleVariant}>{t(`common.roles.${row.role_code}`)}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs uppercase text-muted-foreground">
                          {row.preferred_locale}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={row.is_active ? "success" : "secondary"}>
                            {row.is_active ? t("admin.common.active") : t("admin.common.inactive")}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEdit(row)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>{t("admin.common.edit")}</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isSelf}
                              title={isSelf ? t("admin.users.selfProtected") : t("admin.common.delete")}
                              onClick={() => setDeletingUser(row)}
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 md:hidden">
              {users.map((row) => {
                const isSelf = row.id === currentUser?.id;
                const roleVariant =
                  row.role_code === "admin"
                    ? "destructive"
                    : row.role_code === "analyst"
                      ? "warning"
                      : "default";

                return (
                  <div
                    key={row.id}
                    className="space-y-3 rounded-lg border bg-card p-3.5 text-sm shadow-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="break-words font-medium text-foreground">{row.full_name}</div>
                      <div className="break-all text-xs text-muted-foreground">{row.email}</div>
                      <div className="text-xs text-muted-foreground">{row.department}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={roleVariant}>{t(`common.roles.${row.role_code}`)}</Badge>
                      <Badge variant={row.is_active ? "success" : "secondary"}>
                        {row.is_active ? t("admin.common.active") : t("admin.common.inactive")}
                      </Badge>
                      <Badge variant="outline" className="uppercase">
                        {row.preferred_locale}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-2 border-t pt-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => openEdit(row)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>{t("admin.common.edit")}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSelf}
                        aria-label={t("admin.common.delete")}
                        title={isSelf ? t("admin.users.selfProtected") : t("admin.common.delete")}
                        onClick={() => setDeletingUser(row)}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t("admin.common.delete")}</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>

      <AdminModal
        open={modalMode !== null}
        title={
          modalMode === "create" ? t("admin.users.createTitle") : t("admin.users.editTitle")
        }
        onClose={() => setModalMode(null)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {modalMode === "create" && (
            <div className="space-y-1.5">
              <label htmlFor="admin-user-email" className="text-xs font-medium text-muted-foreground">
                {t("admin.users.fields.email")}
              </label>
              <Input
                id="admin-user-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder={t("admin.users.fields.emailPlaceholder")}
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="admin-user-name" className="text-xs font-medium text-muted-foreground">
                {t("admin.users.fields.fullName")}
              </label>
              <Input
                id="admin-user-name"
                required
                minLength={2}
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                placeholder={t("admin.users.fields.fullNamePlaceholder")}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-user-dept" className="text-xs font-medium text-muted-foreground">
                {t("admin.users.fields.department")}
              </label>
              <Input
                id="admin-user-dept"
                required
                minLength={2}
                value={form.department}
                onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
                placeholder={t("admin.users.fields.departmentPlaceholder")}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="admin-user-role" className="text-xs font-medium text-muted-foreground">
                {t("admin.users.fields.role")}
              </label>
              <select
                id="admin-user-role"
                disabled={isSelfEditing}
                value={form.role_code}
                onChange={(e) => setForm((f) => ({ ...f, role_code: e.target.value as RoleCode }))}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base disabled:opacity-50 sm:text-sm"
              >
                {(roles.length > 0
                  ? roles.map((r) => r.code)
                  : (["executive", "analyst", "admin"] as RoleCode[])
                ).map((code) => (
                  <option key={code} value={code}>
                    {t(`common.roles.${code}`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-user-locale" className="text-xs font-medium text-muted-foreground">
                {t("admin.users.fields.locale")}
              </label>
              <select
                id="admin-user-locale"
                value={form.preferred_locale}
                onChange={(e) =>
                  setForm((f) => ({ ...f, preferred_locale: e.target.value as Locale }))
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base sm:text-sm"
              >
                <option value="en">{t("admin.users.locales.en")}</option>
                <option value="ru">{t("admin.users.locales.ru")}</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-user-password" className="text-xs font-medium text-muted-foreground">
              {modalMode === "create"
                ? t("admin.users.fields.password")
                : t("admin.users.fields.passwordOptional")}
            </label>
            <Input
              id="admin-user-password"
              type="password"
              required={modalMode === "create"}
              minLength={8}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder={t("admin.users.fields.passwordPlaceholder")}
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              disabled={isSelfEditing}
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              className="h-4 w-4 rounded border-input"
            />
            <span>{t("admin.users.fields.isActive")}</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalMode(null)}>
              {t("admin.common.cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? t("admin.common.saving")
                : modalMode === "create"
                  ? t("admin.common.create")
                  : t("admin.common.save")}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={deletingUser !== null}
        title={t("admin.users.deleteTitle")}
        onClose={() => setDeletingUser(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("admin.users.deleteConfirm", { email: deletingUser?.email ?? "" })}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDeletingUser(null)}>
              {t("admin.common.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMut.isPending}
              onClick={() => deletingUser && deleteMut.mutate(deletingUser.id)}
            >
              {t("admin.common.confirmDelete")}
            </Button>
          </div>
        </div>
      </AdminModal>
    </Card>
  );
}
