"""Pydantic schemas for anomaly detection and risk triage workflows."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

SeverityLevel = Literal["low", "medium", "high", "critical"]
AnomalyStatus = Literal["open", "investigating", "mitigated", "dismissed"]


class AssignableAnalyst(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role_code: str
    department: str


class AnomalyItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    company_name: str
    company_ticker: str
    financial_record_id: int | None
    assigned_to_id: int | None
    assigned_to_name: str | None
    period_date: date
    region: str
    product_line: str
    metric_name: str
    actual_value: float
    expected_value: float
    anomaly_score: float
    detection_method: str
    severity: SeverityLevel
    status: AnomalyStatus
    title: str
    summary: str
    resolution_notes: str
    detected_at: datetime
    updated_at: datetime


class AnomalyListResponse(BaseModel):
    items: list[AnomalyItem]
    counts_by_severity: dict[str, int]
    counts_by_status: dict[str, int]
    assignable_analysts: list[AssignableAnalyst]


class AnomalyScanRequest(BaseModel):
    company_id: int | None = None


class AnomalyScanResponse(BaseModel):
    scanned_records: int
    new_anomalies: int
    total_open_anomalies: int


class AnomalyUpdateRequest(BaseModel):
    status: AnomalyStatus | None = None
    assigned_to_id: int | None = None
    resolution_notes: str | None = Field(default=None, max_length=2000)
