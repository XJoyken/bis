"""Pydantic schemas for Global Multi-Entity Search (DEMO-03)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

EntityType = Literal["companies", "anomalies", "scenarios", "reports"]
ALL_ENTITY_TYPES: tuple[EntityType, ...] = ("companies", "anomalies", "scenarios", "reports")


class SearchHit(BaseModel):
    entity_type: EntityType
    entity_id: int
    title: str
    subtitle: str
    badge: str
    route_path: str
    meta: str = ""


class GlobalSearchResponse(BaseModel):
    query: str
    total_hits: int
    counts_by_type: dict[str, int] = Field(default_factory=dict)
    results: list[SearchHit] = Field(default_factory=list)
