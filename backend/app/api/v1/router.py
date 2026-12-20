"""Root v1 router pre-mounting all Work Package modules to prevent Phase 2 merge conflicts."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import (
    admin,
    advisor,
    anomalies,
    auth,
    competitors,
    dashboard,
    forecasts,
    reports,
    scenarios,
    search,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(dashboard.router)
api_router.include_router(competitors.router)
api_router.include_router(anomalies.router)
api_router.include_router(reports.router)
api_router.include_router(forecasts.router)
api_router.include_router(scenarios.router)
api_router.include_router(advisor.router)
api_router.include_router(search.router)
api_router.include_router(admin.router)
