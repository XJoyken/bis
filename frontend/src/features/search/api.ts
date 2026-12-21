import { apiRequest } from "@/lib/api";
import type { GlobalSearchResponse, SearchEntityType } from "./types";

export async function fetchGlobalSearch(params: {
  q: string;
  entityType: SearchEntityType | "all";
  limit?: number;
  locale?: "en" | "ru";
}): Promise<GlobalSearchResponse> {
  const qs = new URLSearchParams();
  if (params.q.trim()) {
    qs.set("q", params.q.trim());
  }
  if (params.entityType !== "all") {
    qs.set("types", params.entityType);
  }
  qs.set("limit", String(params.limit ?? 30));
  if (params.locale) {
    qs.set("locale", params.locale);
  }
  return apiRequest<GlobalSearchResponse>(`/search?${qs.toString()}`);
}
