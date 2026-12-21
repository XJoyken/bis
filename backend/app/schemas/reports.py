"""Pydantic schemas for strategic reports, exports, and CSV financial imports."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

ReportStatus = Literal["draft", "published", "archived"]


class ReportScenarioOption(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    name: str
    horizon_months: int
    breakeven_risk_level: str


class ReportItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    company_name: str
    company_ticker: str
    scenario_id: int | None
    scenario_name: str | None
    author_id: int | None
    author_name: str | None
    title: str
    executive_summary: str
    content_markdown: str
    status: ReportStatus
    created_at: datetime
    updated_at: datetime


class ReportCreateRequest(BaseModel):
    company_id: int
    scenario_id: int | None = None
    title: str | None = Field(default=None, max_length=180)
    executive_summary: str | None = Field(default=None, max_length=2000)
    content_markdown: str | None = None
    status: ReportStatus = "draft"
    auto_generate: bool = False
    locale: Literal["en", "ru"] = "en"


class ReportUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=180)
    executive_summary: str | None = Field(default=None, min_length=2, max_length=2000)
    content_markdown: str | None = Field(default=None, min_length=2)
    scenario_id: int | None = None
    status: ReportStatus | None = None


class CsvImportResponse(BaseModel):
    inserted: int
    updated: int
    rejected_rows: int
    errors: list[str]
