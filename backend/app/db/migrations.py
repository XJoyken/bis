"""Programmatic Alembic migration helpers and legacy pre-Alembic schema upgrades."""

from __future__ import annotations

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, text
from sqlalchemy.engine import Connection, Engine

import app.models.entities  # noqa: F401
from app.core.config import settings
from app.db.base import Base
from app.db.session import create_db_engine

BACKEND_DIR = Path(__file__).resolve().parents[2]
ALEMBIC_INI_PATH = BACKEND_DIR / "alembic.ini"
ALEMBIC_SCRIPT_DIR = BACKEND_DIR / "alembic"

TIMESTAMP_COLUMNS: tuple[tuple[str, str], ...] = (
    ("users", "created_at"),
    ("companies", "created_at"),
    ("financial_records", "created_at"),
    ("alert_thresholds", "updated_at"),
    ("anomalies", "detected_at"),
    ("anomalies", "updated_at"),
    ("forecast_runs", "created_at"),
    ("scenarios", "created_at"),
    ("scenarios", "updated_at"),
    ("reports", "created_at"),
    ("reports", "updated_at"),
    ("audit_logs", "created_at"),
)


def build_alembic_config(bind_or_url: Engine | Connection | str | None = None) -> Config:
    """Build an Alembic Config bound to the repo's alembic directory and target DB."""
    cfg = Config(str(ALEMBIC_INI_PATH))
    cfg.set_main_option("script_location", str(ALEMBIC_SCRIPT_DIR))
    cfg.attributes["configure_logger"] = False

    if isinstance(bind_or_url, (Engine, Connection)):
        cfg.attributes["connection"] = bind_or_url
    elif isinstance(bind_or_url, str) and bind_or_url.strip():
        url = bind_or_url.strip()
        cfg.attributes["database_url"] = url
        cfg.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    else:
        url = settings.database_url
        cfg.attributes["database_url"] = url
        cfg.set_main_option("sqlalchemy.url", url.replace("%", "%%"))

    return cfg


def _convert_legacy_naive_timestamps(conn: Connection) -> None:
    """Convert any pre-Alembic naive timestamp columns across the 11 tables to TIMESTAMPTZ."""
    rows = conn.execute(
        text(
            "SELECT table_name, column_name "
            "FROM information_schema.columns "
            "WHERE table_schema = current_schema() "
            "AND data_type = 'timestamp without time zone'"
        )
    ).all()
    naive_columns = {(str(row[0]), str(row[1])) for row in rows}
    for table_name, column_name in TIMESTAMP_COLUMNS:
        if (table_name, column_name) in naive_columns:
            conn.execute(
                text(
                    f'ALTER TABLE "{table_name}" '
                    f'ALTER COLUMN "{column_name}" '
                    f'TYPE TIMESTAMPTZ USING "{column_name}" AT TIME ZONE \'UTC\''
                )
            )


def _upgrade_with_engine(eng: Engine) -> None:
    existing_tables = set(inspect(eng).get_table_names())
    cfg = build_alembic_config(eng)
    if "roles" in existing_tables and "alembic_version" not in existing_tables:
        with eng.begin() as conn:
            _convert_legacy_naive_timestamps(conn)
        command.stamp(cfg, "head")
    else:
        command.upgrade(cfg, "head")


def _upgrade_with_connection(conn: Connection) -> None:
    existing_tables = set(inspect(conn).get_table_names())
    cfg = build_alembic_config(conn)
    if "roles" in existing_tables and "alembic_version" not in existing_tables:
        _convert_legacy_naive_timestamps(conn)
        command.stamp(cfg, "head")
    else:
        command.upgrade(cfg, "head")


def upgrade_db_to_head(bind_or_url: Engine | Connection | str | None = None) -> None:
    """Upgrade a fresh or legacy pre-Alembic database to the latest Alembic head revision."""
    if isinstance(bind_or_url, Connection):
        _upgrade_with_connection(bind_or_url)
        return
    if isinstance(bind_or_url, Engine):
        _upgrade_with_engine(bind_or_url)
        return

    temp_engine = create_db_engine(bind_or_url or settings.database_url)
    try:
        _upgrade_with_engine(temp_engine)
    finally:
        temp_engine.dispose()


def downgrade_db_to_base(bind_or_url: Engine | Connection | str | None = None) -> None:
    """Downgrade a database schema all the way back to Alembic base."""
    if isinstance(bind_or_url, (Engine, Connection)):
        command.downgrade(build_alembic_config(bind_or_url), "base")
        return

    temp_engine = create_db_engine(bind_or_url or settings.database_url)
    try:
        command.downgrade(build_alembic_config(temp_engine), "base")
    finally:
        temp_engine.dispose()


def drop_all_tables_and_alembic(bind: Engine | Connection) -> None:
    """Drop all application tables along with Alembic's version tracking table."""
    Base.metadata.drop_all(bind=bind)
    if isinstance(bind, Engine):
        with bind.begin() as conn:
            conn.execute(text("DROP TABLE IF EXISTS alembic_version"))
    else:
        bind.execute(text("DROP TABLE IF EXISTS alembic_version"))
