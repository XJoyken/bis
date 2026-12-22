import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createAdminCompany,
  deleteAdminCompany,
  fetchAdminCompanies,
  updateAdminCompany,
} from "@/features/admin/api";
import type { AdminCompany, AdminCompanyPayload } from "@/features/admin/types";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { AdminModal } from "./AdminModal";

interface CompanyFormState {
  name: string;
  ticker: string;
  slug: string;
  sector: string;
  headquarters: string;
  brand_color: string;
  is_primary: boolean;
}

const EMPTY_FORM: CompanyFormState = {
  name: "",
  ticker: "",
  slug: "",
  sector: "Enterprise Technology",
  headquarters: "",
  brand_color: "#2563eb",
  is_primary: false,
};

export function CompaniesTab() {
  const { t } = useI18n();
  const queryClient = useQueryClient();

  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingCompany, setEditingCompany] = useState<AdminCompany | null>(null);
  const [deletingCompany, setDeletingCompany] = useState<AdminCompany | null>(null);
  const [form, setForm] = useState<CompanyFormState>(EMPTY_FORM);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );

  const { data: companies = [], isLoading } = useQuery({
    queryKey: ["admin", "companies"],
    queryFn: fetchAdminCompanies,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "companies"] });
    void queryClient.invalidateQueries({ queryKey: ["companies"] });
    void queryClient.invalidateQueries({ queryKey: ["global-search"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
  };

  const createMut = useMutation({
    mutationFn: (payload: AdminCompanyPayload) => createAdminCompany(payload),
    onSuccess: (created) => {
      invalidate();
      setModalMode(null);
      setFeedback({
        type: "success",
        message: t("admin.companies.createdToast", { name: created.name }),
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
    mutationFn: ({ id, payload }: { id: number; payload: AdminCompanyPayload }) =>
      updateAdminCompany(id, payload),
    onSuccess: (updated) => {
      invalidate();
      setModalMode(null);
      setEditingCompany(null);
      setFeedback({
        type: "success",
        message: t("admin.companies.updatedToast", { name: updated.name }),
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
    mutationFn: (id: number) => deleteAdminCompany(id),
    onSuccess: () => {
      invalidate();
      setDeletingCompany(null);
      setFeedback({ type: "success", message: t("admin.companies.deletedToast") });
    },
    onError: (err) => {
      setDeletingCompany(null);
      setFeedback({
        type: "error",
        message: err instanceof ApiError ? err.detail : t("admin.common.unexpectedError"),
      });
    },
  });

  const openCreate = () => {
    setFeedback(null);
    setEditingCompany(null);
    setForm(EMPTY_FORM);
    setModalMode("create");
  };

  const openEdit = (comp: AdminCompany) => {
    setFeedback(null);
    setEditingCompany(comp);
    setForm({
      name: comp.name,
      ticker: comp.ticker,
      slug: comp.slug,
      sector: comp.sector,
      headquarters: comp.headquarters,
      brand_color: comp.brand_color,
      is_primary: comp.is_primary,
    });
    setModalMode("edit");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: AdminCompanyPayload = {
      name: form.name.trim(),
      ticker: form.ticker.trim().toUpperCase(),
      sector: form.sector.trim(),
      headquarters: form.headquarters.trim(),
      brand_color: form.brand_color,
      is_primary: form.is_primary,
    };
    if (form.slug.trim()) {
      payload.slug = form.slug.trim().toLowerCase();
    }

    if (modalMode === "create") {
      createMut.mutate(payload);
    } else if (modalMode === "edit" && editingCompany) {
      updateMut.mutate({ id: editingCompany.id, payload });
    }
  };

  const isSubmitting = createMut.isPending || updateMut.isPending;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>{t("admin.companies.title")}</CardTitle>
          <CardDescription>{t("admin.companies.description")}</CardDescription>
        </div>
        <Button type="button" size="sm" onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          <span>{t("admin.companies.addButton")}</span>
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
        ) : companies.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            {t("admin.common.noRecords")}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-md border md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">{t("admin.companies.columns.company")}</th>
                    <th className="px-4 py-2.5 font-medium">{t("admin.companies.columns.ticker")}</th>
                    <th className="px-4 py-2.5 font-medium">{t("admin.companies.columns.sector")}</th>
                    <th className="px-4 py-2.5 font-medium">
                      {t("admin.companies.columns.headquarters")}
                    </th>
                    <th className="px-4 py-2.5 font-medium">{t("admin.companies.columns.type")}</th>
                    <th className="px-4 py-2.5 text-right font-medium">{t("admin.common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {companies.map((comp) => (
                    <tr key={comp.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border"
                            style={{ backgroundColor: comp.brand_color }}
                          />
                          <div>
                            <div className="font-medium text-foreground">{comp.name}</div>
                            <div className="text-xs text-muted-foreground">{comp.slug}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{comp.ticker}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{comp.sector}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{comp.headquarters}</td>
                      <td className="px-4 py-3">
                        <Badge variant={comp.is_primary ? "default" : "secondary"}>
                          {comp.is_primary
                            ? t("admin.companies.primaryBadge")
                            : t("admin.companies.peerBadge")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openEdit(comp)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>{t("admin.common.edit")}</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={comp.is_primary}
                            title={
                              comp.is_primary
                                ? t("admin.companies.primaryProtected")
                                : t("admin.common.delete")
                            }
                            onClick={() => setDeletingCompany(comp)}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 md:hidden">
              {companies.map((comp) => (
                <div
                  key={comp.id}
                  className="space-y-3 rounded-lg border bg-card p-3.5 text-sm shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border"
                        style={{ backgroundColor: comp.brand_color }}
                      />
                      <div className="min-w-0">
                        <div className="break-words font-medium text-foreground">{comp.name}</div>
                        <div className="truncate font-mono text-xs text-muted-foreground">
                          {comp.slug}
                        </div>
                      </div>
                    </div>
                    <Badge variant="outline" className="shrink-0">
                      {comp.ticker}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={comp.is_primary ? "default" : "secondary"}>
                      {comp.is_primary
                        ? t("admin.companies.primaryBadge")
                        : t("admin.companies.peerBadge")}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-1 text-xs text-muted-foreground">
                    <div className="break-words">
                      <span className="font-medium text-foreground">
                        {t("admin.companies.columns.sector")}:
                      </span>{" "}
                      {comp.sector}
                    </div>
                    <div className="break-words">
                      <span className="font-medium text-foreground">
                        {t("admin.companies.columns.headquarters")}:
                      </span>{" "}
                      {comp.headquarters}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 border-t pt-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => openEdit(comp)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>{t("admin.common.edit")}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={comp.is_primary}
                      aria-label={t("admin.common.delete")}
                      title={
                        comp.is_primary
                          ? t("admin.companies.primaryProtected")
                          : t("admin.common.delete")
                      }
                      onClick={() => setDeletingCompany(comp)}
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t("admin.common.delete")}</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>

      <AdminModal
        open={modalMode !== null}
        title={
          modalMode === "create"
            ? t("admin.companies.createTitle")
            : t("admin.companies.editTitle")
        }
        onClose={() => setModalMode(null)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="admin-comp-name" className="text-xs font-medium text-muted-foreground">
                {t("admin.companies.fields.name")}
              </label>
              <Input
                id="admin-comp-name"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder={t("admin.companies.fields.namePlaceholder")}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-comp-ticker" className="text-xs font-medium text-muted-foreground">
                {t("admin.companies.fields.ticker")}
              </label>
              <Input
                id="admin-comp-ticker"
                required
                maxLength={16}
                value={form.ticker}
                onChange={(e) => setForm((f) => ({ ...f, ticker: e.target.value.toUpperCase() }))}
                placeholder={t("admin.companies.fields.tickerPlaceholder")}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="admin-comp-sector" className="text-xs font-medium text-muted-foreground">
                {t("admin.companies.fields.sector")}
              </label>
              <Input
                id="admin-comp-sector"
                required
                minLength={2}
                value={form.sector}
                onChange={(e) => setForm((f) => ({ ...f, sector: e.target.value }))}
                placeholder={t("admin.companies.fields.sectorPlaceholder")}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-comp-hq" className="text-xs font-medium text-muted-foreground">
                {t("admin.companies.fields.headquarters")}
              </label>
              <Input
                id="admin-comp-hq"
                required
                minLength={2}
                value={form.headquarters}
                onChange={(e) => setForm((f) => ({ ...f, headquarters: e.target.value }))}
                placeholder={t("admin.companies.fields.headquartersPlaceholder")}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="admin-comp-slug" className="text-xs font-medium text-muted-foreground">
                {t("admin.companies.fields.slug")}
              </label>
              <Input
                id="admin-comp-slug"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase() }))}
                placeholder={t("admin.companies.fields.slugPlaceholder")}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-comp-color" className="text-xs font-medium text-muted-foreground">
                {t("admin.companies.fields.brandColor")}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="admin-comp-color"
                  type="color"
                  value={form.brand_color}
                  onChange={(e) => setForm((f) => ({ ...f, brand_color: e.target.value }))}
                  className="h-9 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
                />
                <Input
                  value={form.brand_color}
                  onChange={(e) => setForm((f) => ({ ...f, brand_color: e.target.value }))}
                  pattern="^#[0-9a-fA-F]{6}$"
                />
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.is_primary}
              onChange={(e) => setForm((f) => ({ ...f, is_primary: e.target.checked }))}
              className="h-4 w-4 rounded border-input"
            />
            <span>{t("admin.companies.fields.isPrimary")}</span>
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
        open={deletingCompany !== null}
        title={t("admin.companies.deleteTitle")}
        onClose={() => setDeletingCompany(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("admin.companies.deleteConfirm", { name: deletingCompany?.name ?? "" })}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDeletingCompany(null)}>
              {t("admin.common.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMut.isPending}
              onClick={() => deletingCompany && deleteMut.mutate(deletingCompany.id)}
            >
              {t("admin.common.confirmDelete")}
            </Button>
          </div>
        </div>
      </AdminModal>
    </Card>
  );
}
