"""Auth, profile, and quick demo login schemas."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class LoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=160, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=4, max_length=128)


class DemoLoginRequest(BaseModel):
    role: Literal["executive", "analyst", "admin"]


class UserProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    department: str
    preferred_locale: str
    role_code: str
    role_name: str
    is_active: bool


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    department: str | None = Field(default=None, min_length=2, max_length=100)
    preferred_locale: Literal["en", "ru"] | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfile


class DemoAccountInfo(BaseModel):
    role_code: str
    role_name: str
    email: str
    full_name: str
    department: str


class AuthLoginConfig(BaseModel):
    demo_login_enabled: bool
    demo_accounts: list[DemoAccountInfo]


class CompanyBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    name: str
    ticker: str
    sector: str
    headquarters: str
    is_primary: bool
    brand_color: str
