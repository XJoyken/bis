"""SQLAlchemy 2.0 PostgreSQL engine, bootstrap helpers, and session factory."""

from __future__ import annotations

import re
import time
from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.exc import OperationalError, ProgrammingError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings

_SAFE_DB_NAME_RE = re.compile(r"^[A-Za-z0-9_]+$")


def wait_for_db(eng: Engine, *, retries: int = 10, delay_seconds: float = 0.5) -> None:
    """Verify database connectivity with brief retries before failing clearly."""
    last_err: Exception | None = None
    for attempt in range(1, max(1, retries) + 1):
        try:
            with eng.connect() as conn:
                conn.execute(text("SELECT 1"))
            return
        except OperationalError as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(delay_seconds)
    raise RuntimeError(
        "PostgreSQL is unreachable. Start the local database container with "
        "`make db-up` (or `docker compose up -d postgres`) and verify DATABASE_URL."
    ) from last_err


def ensure_database_exists(db_url: str, *, retries: int = 10, delay_seconds: float = 0.5) -> None:
    """Create the target PostgreSQL database via the maintenance `postgres` DB if missing."""
    url = make_url(db_url)
    if url.get_backend_name() != "postgresql":
        return

    db_name = url.database
    if not db_name:
        return
    if not _SAFE_DB_NAME_RE.fullmatch(db_name):
        raise ValueError(f"Unsafe PostgreSQL database name: {db_name!r}")

    admin_url = url.set(database="postgres")
    admin_engine = create_engine(
        admin_url,
        isolation_level="AUTOCOMMIT",
        pool_pre_ping=True,
        future=True,
    )
    try:
        wait_for_db(admin_engine, retries=retries, delay_seconds=delay_seconds)
        with admin_engine.connect() as conn:
            exists = conn.execute(
                text("SELECT 1 FROM pg_database WHERE datname = :name"),
                {"name": db_name},
            ).scalar()
            if not exists:
                try:
                    conn.execute(text(f'CREATE DATABASE "{db_name}"'))
                except ProgrammingError as exc:
                    sqlstate = getattr(exc.orig, "sqlstate", None) or getattr(exc.orig, "pgcode", None)
                    if sqlstate != "42P04" and "already exists" not in str(exc).lower():
                        raise
    finally:
        admin_engine.dispose()


def create_db_engine(db_url: str | None = None) -> Engine:
    url = db_url or settings.database_url
    parsed = make_url(url)
    engine_kwargs: dict[str, object] = {
        "future": True,
        "pool_pre_ping": True,
    }
    if parsed.get_backend_name() == "postgresql":
        engine_kwargs["pool_size"] = 5
        engine_kwargs["max_overflow"] = 10
    return create_engine(url, **engine_kwargs)


engine = create_db_engine()
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, class_=Session)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
