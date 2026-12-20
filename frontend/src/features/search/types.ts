export type SearchEntityType = "companies" | "anomalies" | "scenarios" | "reports";

export const SEARCH_ENTITY_TYPES: SearchEntityType[] = [
  "companies",
  "anomalies",
  "scenarios",
  "reports",
];

export interface SearchHit {
  entity_type: SearchEntityType;
  entity_id: number;
  title: string;
  subtitle: string;
  badge: string;
  route_path: string;
  meta: string;
}

export interface GlobalSearchResponse {
  query: string;
  total_hits: number;
  counts_by_type: Record<SearchEntityType, number>;
  results: SearchHit[];
}
