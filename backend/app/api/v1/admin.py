"""Admin Panel CRUD & RBAC endpoints (WP-04 owner; admin-only RBAC enforced in Phase 1)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.deps import require_roles
from app.models.entities import User

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/status")
def admin_module_status(current_user: User = Depends(require_roles("admin"))) -> dict[str, str]:
    return {
        "module": "admin",
        "work_package": "WP-04",
        "status": "ready_for_implementation",
        "admin_email": current_user.email,
    }
