"""Pydantic schemas for Admin Panel CRUD, Audit Log, and Demo DB Reset (DEMO-04)."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
SLUG_PATTERN = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
HEX_COLOR_PATTERN = r"^#[0-9a-fA-F]{6}$"
METRIC_KEY_PATTERN = r"^[a-z0-9_]{2,64}$"

RoleCodeLiteral = Literal["executive", "analyst", "admin"]
LocaleLiteral = Literal["en", "ru"]


class RoleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    description: str


class AdminUserRead(BaseModel):
    id: int
    email: str
    full_name: str
    department: str
    preferred_locale: str
    role_id: int
    role_code: str
    role_name: str
    is_active: bool
    created_at: datetime


class AdminUserCreate(BaseModel):
    email: str = Field(min_length=5, max_length=160, pattern=EMAIL_PATTERN)
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    department: str = Field(default="Operations", min_length=2, max_length=100)
    role_code: RoleCodeLiteral = "analyst"
    preferred_locale: LocaleLiteral = "en"
    is_active: bool = True


class AdminUserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    department: str | None = Field(default=None, min_length=2, max_length=100)
    role_code: RoleCodeLiteral | None = None
    preferred_locale: LocaleLiteral | None = None
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=8, max_length=128)


class AdminCompanyRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    name: str
    ticker: str
    sector: str
    headquarters: str
    is_primary: bool
    brand_color: str
    created_at: datetime


class AdminCompanyCreate(BaseModel):
    slug: str | None = Field(default=None, min_length=2, max_length=64, pattern=SLUG_PATTERN)
    name: str = Field(min_length=2, max_length=120)
    ticker: str = Field(min_length=1, max_length=16)
    sector: str = Field(min_length=2, max_length=80)
    headquarters: str = Field(default="Global", min_length=2, max_length=100)
    is_primary: bool = False
    brand_color: str = Field(default="#2563eb", pattern=HEX_COLOR_PATTERN)


class AdminCompanyUpdate(BaseModel):
    slug: str | None = Field(default=None, min_length=2, max_length=64, pattern=SLUG_PATTERN)
    name: str = Field(min_length=2, max_length=120)
    ticker: str = Field(min_length=1, max_length=16)
    sector: str = Field(min_length=2, max_length=80)
    headquarters: str = Field(default="Global", min_length=2, max_length=100)
    is_primary: bool = False
    brand_color: str = Field(default="#2563eb", pattern=HEX_COLOR_PATTERN)


class AdminMacroRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    period_date: date
    series_code: str
    indicator_name: str
    value: float
    unit: str
    source: str


class AdminMacroCreate(BaseModel):
    period_date: date
    series_code: str = Field(min_length=2, max_length=32)
    indicator_name: str = Field(min_length=2, max_length=120)
    value: float
    unit: str = Field(min_length=1, max_length=32)
    source: str = Field(default="FRED", min_length=1, max_length=48)


class AdminMacroUpdate(BaseModel):
    period_date: date
    series_code: str = Field(min_length=2, max_length=32)
    indicator_name: str = Field(min_length=2, max_length=120)
    value: float
    unit: str = Field(min_length=1, max_length=32)
    source: str = Field(default="FRED", min_length=1, max_length=48)


class AdminThresholdRead(BaseModel):
    id: int
    company_id: int | None
    company_name: str | None
    metric_key: str
    warn_value: float
    critical_value: float
    updated_by_email: str | None
    updated_at: datetime


class AdminThresholdCreate(BaseModel):
    company_id: int | None = None
    metric_key: str = Field(min_length=2, max_length=64, pattern=METRIC_KEY_PATTERN)
    warn_value: float
    critical_value: float


class AdminThresholdUpdate(BaseModel):
    warn_value: float
    critical_value: float


class AdminAuditLogRead(BaseModel):
    id: int
    actor_id: int | None
    actor_email: str | None
    actor_name: str | None
    action: str
    entity_type: str
    entity_id: str
    details: dict[str, Any]
    created_at: datetime


class ResetDbCounts(BaseModel):
    roles: int
    users: int
    companies: int
    financial_records: int
    macro_indicators: int
    alert_thresholds: int
    anomalies: int
    scenarios: int
    reports: int


class ResetDbResponse(BaseModel):
    status: str = "ok"
    counts: ResetDbCounts
