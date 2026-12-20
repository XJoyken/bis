import { apiRequest } from "@/lib/api";
import type { GlobalSearchResponse, SearchEntityType } from "./types";

export async function fetchGlobalSearch(params: {
  q: string;
  entityType: SearchEntityType | "all";
  limit?: number;
}): Promise<GlobalSearchResponse> {
  const qs = new URLSearchParams();
  if (params.q.trim()) {
    qs.set("q", params.q.trim());
  }
  if (params.entityType !== "all") {
    qs.set("types", params.entityType);
  }
  qs.set("limit", String(params.limit ?? 30));
  return apiRequest<GlobalSearchResponse>(`/search?${qs.toString()}`);
}
