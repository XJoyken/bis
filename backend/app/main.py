"""FastAPI application entrypoint for StratOS ESS/DSS."""

from __future__ import annotations

import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import unquote

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from starlette.routing import Match, Route
from starlette.types import Scope

from app.api.v1.router import api_router
from app.core.config import settings
from app.db.migrations import upgrade_db_to_head
from app.db.seed import seed_if_empty
from app.db.session import SessionLocal, engine, ensure_database_exists, get_db, wait_for_db

logger = logging.getLogger(__name__)


def _has_unsafe_path_segments(path_value: str) -> bool:
    if "\x00" in path_value or "\\" in path_value:
        return True
    return ".." in path_value.split("/")


class _SpaFallbackRoute(Route):
    """Catch-all SPA route that never intercepts `/api` or `/api/...` paths."""

    def matches(self, scope: Scope) -> tuple[Match, Scope]:
        if scope.get("type") == "http":
            path = scope.get("path", "")
            if path == "/api" or path.startswith("/api/"):
                return Match.NONE, {}
        return super().matches(scope)


def mount_frontend_spa(target_app: FastAPI, dist_dir: str | Path) -> bool:
    """Optionally serve a built Vite frontend and SPA fallback routes from `dist_dir`."""
    raw_dir = str(dist_dir).strip()
    if not raw_dir:
        return False

    dist_root = Path(raw_dir).resolve()
    index_file = dist_root / "index.html"
    if not dist_root.is_dir() or not index_file.is_file():
        logger.warning("FRONTEND_DIST_DIR '%s' does not contain index.html; skipping SPA mount.", raw_dir)
        return False

    assets_dir = dist_root / "assets"
    if assets_dir.is_dir():
        target_app.mount(
            "/assets",
            StaticFiles(directory=str(assets_dir)),
            name="frontend-assets",
        )

    def serve_spa(request: Request) -> FileResponse:
        full_path = str(request.path_params.get("full_path", ""))
        raw_path_bytes = request.scope.get("raw_path", b"")
        raw_path_str = (
            raw_path_bytes.decode("latin-1", errors="ignore").split("?", 1)[0]
            if isinstance(raw_path_bytes, (bytes, bytearray))
            else ""
        )
        decoded_raw_path = unquote(raw_path_str)

        if _has_unsafe_path_segments(full_path) or _has_unsafe_path_segments(decoded_raw_path):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")

        rel_path = full_path.lstrip("/")
        if rel_path == "assets" or rel_path.startswith("assets/"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")

        if rel_path:
            try:
                candidate = (dist_root / rel_path).resolve()
                if not candidate.is_relative_to(dist_root):
                    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")
                is_file = candidate.is_file()
            except OSError as exc:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found") from exc
            if is_file:
                headers = {"Cache-Control": "no-cache"} if candidate == index_file else None
                return FileResponse(candidate, headers=headers)

        return FileResponse(index_file, media_type="text/html", headers={"Cache-Control": "no-cache"})

    target_app.router.routes.append(
        _SpaFallbackRoute(
            "/{full_path:path}",
            endpoint=serve_spa,
            methods=["GET", "HEAD"],
            include_in_schema=False,
        )
    )
    return True


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    ensure_database_exists(settings.database_url)
    wait_for_db(engine)
    upgrade_db_to_head(engine)
    with SessionLocal() as db:
        seed_if_empty(db)
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["system"])
def healthcheck(db: Session = Depends(get_db)) -> dict[str, str]:
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable.",
        ) from exc
    return {"status": "ok", "service": "stratos-backend", "database": "postgresql"}


app.include_router(api_router, prefix=settings.api_v1_prefix)
if settings.frontend_dist_dir:
    mount_frontend_spa(app, settings.frontend_dist_dir)
