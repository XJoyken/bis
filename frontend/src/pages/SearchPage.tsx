import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  FileSpreadsheet,
  Search,
  Sliders,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { fetchGlobalSearch } from "@/features/search/api";
import {
  SEARCH_ENTITY_TYPES,
  type SearchEntityType,
  type SearchHit,
} from "@/features/search/types";
import { useAuth } from "@/lib/auth-context";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type FilterOption = "all" | SearchEntityType;

const ENTITY_ICONS: Record<SearchEntityType, React.ComponentType<{ className?: string }>> = {
  companies: Building2,
  anomalies: AlertTriangle,
  scenarios: Sliders,
  reports: FileSpreadsheet,
};

const ENTITY_PILL_STYLES: Record<SearchEntityType, string> = {
  companies: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20",
  anomalies: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20",
  scenarios: "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/20",
  reports: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
};

const KNOWN_BADGE_KEYS = new Set([
  "critical",
  "high",
  "medium",
  "low",
  "moderate",
  "elevated",
  "published",
  "draft",
  "archived",
]);

function getBadgeVariant(
  badge: string
): "destructive" | "warning" | "success" | "secondary" | "outline" {
  const lower = badge.toLowerCase();
  if (lower === "critical" || lower === "elevated") return "destructive";
  if (lower === "high" || lower === "moderate" || lower === "medium") return "warning";
  if (lower === "published" || lower === "low") return "success";
  if (lower === "draft" || lower === "archived") return "secondary";
  return "outline";
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightText({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed) {
    return <>{text}</>;
  }
  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, "gi");
  const parts = text.split(regex);
  const lower = trimmed.toLowerCase();
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === lower ? (
          <mark
            key={idx}
            className="rounded bg-primary/20 px-0.5 font-medium text-foreground"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

function parseTypeParam(value: string | null): FilterOption {
  if (value && (SEARCH_ENTITY_TYPES as string[]).includes(value)) {
    return value as SearchEntityType;
  }
  return "all";
}

export function SearchPage() {
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const { setSelectedCompanyId } = useCompany();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQuery = searchParams.get("q") ?? "";
  const activeType = parseTypeParam(searchParams.get("types"));

  const [inputValue, setInputValue] = useState(urlQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(urlQuery);

  useEffect(() => {
    setInputValue(urlQuery);
    setDebouncedQuery(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(inputValue);
      const trimmed = inputValue.trim();
      if (trimmed !== urlQuery.trim()) {
        const next = new URLSearchParams(searchParams);
        if (trimmed) {
          next.set("q", trimmed);
        } else {
          next.delete("q");
        }
        setSearchParams(next, { replace: true });
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [inputValue, urlQuery, searchParams, setSearchParams]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["global-search", debouncedQuery.trim(), activeType, locale, user?.role_code],
    queryFn: () =>
      fetchGlobalSearch({
        q: debouncedQuery,
        entityType: activeType,
        limit: 40,
        locale,
      }),
    placeholderData: (prev) => prev,
  });

  const allCount = useMemo(() => {
    if (!data) return 0;
    return SEARCH_ENTITY_TYPES.reduce(
      (sum, key) => sum + (data.counts_by_type[key] ?? 0),
      0
    );
  }, [data]);

  const groupedSections = useMemo(() => {
    if (!data) return [];
    const typesToShow: SearchEntityType[] =
      activeType === "all" ? SEARCH_ENTITY_TYPES : [activeType];
    return typesToShow
      .map((entityType) => ({
        entityType,
        hits: data.results.filter((hit) => hit.entity_type === entityType),
        totalCount: data.counts_by_type[entityType] ?? 0,
      }))
      .filter((section) => section.hits.length > 0);
  }, [data, activeType]);

  const handleSelectType = (nextType: FilterOption) => {
    const next = new URLSearchParams(searchParams);
    if (nextType === "all") {
      next.delete("types");
    } else {
      next.set("types", nextType);
    }
    setSearchParams(next, { replace: true });
  };

  const handleApplySuggestion = (term: string) => {
    setInputValue(term);
    setDebouncedQuery(term);
    const next = new URLSearchParams(searchParams);
    next.set("q", term);
    setSearchParams(next, { replace: true });
  };

  const handleReset = () => {
    setInputValue("");
    setDebouncedQuery("");
    setSearchParams({}, { replace: true });
  };

  const handleHitClick = (hit: SearchHit) => {
    if (hit.entity_type === "companies") {
      setSelectedCompanyId(hit.entity_id);
      return;
    }
    const queryIdx = hit.route_path.indexOf("?");
    if (queryIdx !== -1) {
      const qs = new URLSearchParams(hit.route_path.slice(queryIdx + 1));
      const companyIdRaw = qs.get("company_id");
      const parsedId = companyIdRaw ? Number(companyIdRaw) : NaN;
      if (Number.isInteger(parsedId) && parsedId > 0) {
        setSelectedCompanyId(parsedId);
      }
    }
  };

  const filterChips: Array<{ key: FilterOption; count: number }> = [
    { key: "all", count: allCount },
    ...SEARCH_ENTITY_TYPES.map((typeKey) => ({
      key: typeKey,
      count: data?.counts_by_type[typeKey] ?? 0,
    })),
  ];

  const suggestionKeys = ["apex", "europe", "recession", "fred"] as const;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Search className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">{t("search.title")}</h1>
            <p className="text-sm text-muted-foreground">{t("search.subtitle")}</p>
          </div>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 p-3.5 sm:p-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={t("search.inputPlaceholder")}
              aria-label={t("search.inputAriaLabel")}
              className="h-10 pl-9 pr-9 text-sm"
            />
            {inputValue && (
              <button
                type="button"
                onClick={() => handleApplySuggestion("")}
                aria-label={t("search.clearQuery")}
                title={t("search.clearQuery")}
                className="absolute right-2.5 top-2.5 rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex w-full min-w-0 flex-nowrap items-center gap-2 overflow-x-auto scrollbar-none pb-1 sm:w-auto sm:flex-wrap sm:pb-0">
              {filterChips.map((chip) => {
                const isSelected = activeType === chip.key;
                const Icon = chip.key === "all" ? Search : ENTITY_ICONS[chip.key];
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => handleSelectType(chip.key)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t(`search.filters.${chip.key}`)}</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                        isSelected
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {chip.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {!inputValue.trim() && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <span>{t("search.suggestionsLabel")}</span>
                {suggestionKeys.map((sKey) => {
                  const term = t(`search.suggestions.${sKey}`);
                  return (
                    <button
                      key={sKey}
                      type="button"
                      onClick={() => handleApplySuggestion(term)}
                      className="rounded-md border border-input bg-muted/40 px-2 py-0.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                    >
                      {term}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div>
          {isLoading
            ? t("search.status.loading")
            : debouncedQuery.trim()
              ? t("search.status.resultsSummary", {
                  count: data?.total_hits ?? 0,
                  query: debouncedQuery.trim(),
                })
              : t("search.status.browseSummary", { count: data?.total_hits ?? 0 })}
        </div>
        {data && data.total_hits > data.results.length && (
          <div>
            {t("search.status.showingSubset", {
              shown: data.results.length,
              total: data.total_hits,
            })}
          </div>
        )}
      </div>

      {isError && (
        <Card className="border-destructive/40">
          <CardContent className="p-4 text-sm text-destructive">
            {t("search.status.error")}
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && data && data.results.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Search className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold">{t("search.empty.title")}</h3>
              <p className="max-w-md text-sm text-muted-foreground">
                {t("search.empty.description")}
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={handleReset}>
              {t("search.actions.resetFilters")}
            </Button>
          </CardContent>
        </Card>
      )}

      {groupedSections.length > 0 && (
        <div className="space-y-6">
          {groupedSections.map((section) => {
            const GroupIcon = ENTITY_ICONS[section.entityType];
            return (
              <section
                key={section.entityType}
                data-search-group={section.entityType}
                className="space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex h-7 w-7 items-center justify-center rounded-md border",
                        ENTITY_PILL_STYLES[section.entityType]
                      )}
                    >
                      <GroupIcon className="h-4 w-4" />
                    </span>
                    <h2 className="text-sm font-semibold tracking-tight text-foreground">
                      {t(`search.filters.${section.entityType}`)}
                    </h2>
                    <Badge variant="secondary" className="font-mono text-xs">
                      {section.totalCount}
                    </Badge>
                  </div>

                  {activeType === "all" ? (
                    <button
                      type="button"
                      onClick={() => handleSelectType(section.entityType)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <span>{t("search.groups.viewAll", { count: section.totalCount })}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectType("all")}
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                    >
                      <span>{t("search.groups.backToAll")}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {section.hits.map((hit) => {
                    const Icon = ENTITY_ICONS[hit.entity_type];
                    const lowerBadge = hit.badge.toLowerCase();
                    const badgeText = KNOWN_BADGE_KEYS.has(lowerBadge)
                      ? t(`search.badges.${lowerBadge}`)
                      : hit.badge;

                    return (
                      <Card
                        key={`${hit.entity_type}-${hit.entity_id}`}
                        className="min-w-0 transition-colors hover:border-primary/40"
                      >
                        <CardContent className="flex h-full flex-col justify-between gap-3 p-3.5 sm:p-4">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                                  ENTITY_PILL_STYLES[hit.entity_type]
                                )}
                              >
                                <Icon className="h-3 w-3" />
                                <span>{t(`search.entityLabels.${hit.entity_type}`)}</span>
                              </span>
                              <Badge variant={getBadgeVariant(hit.badge)}>{badgeText}</Badge>
                            </div>

                            <div>
                              <h3 className="break-words text-sm font-semibold leading-snug text-foreground">
                                <HighlightText text={hit.title} query={debouncedQuery} />
                              </h3>
                              <p className="mt-1 line-clamp-2 break-words text-xs leading-relaxed text-muted-foreground">
                                <HighlightText text={hit.subtitle} query={debouncedQuery} />
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col gap-1.5 border-t pt-2.5 min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between">
                            <span className="min-w-0 truncate text-[11px] text-muted-foreground">
                              {hit.meta}
                            </span>
                            <Link
                              to={hit.route_path}
                              onClick={() => handleHitClick(hit)}
                              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                            >
                              <span>
                                {t("search.actions.openTarget", {
                                  module: t(`search.modules.${hit.entity_type}`),
                                })}
                              </span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
