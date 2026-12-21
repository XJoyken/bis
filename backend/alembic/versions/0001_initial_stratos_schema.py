"""Initial StratOS 11-entity relational schema with TIMESTAMPTZ columns.

Revision ID: 0001_initial_stratos_schema
Revises:
Create Date: 2026-12-21 00:00:00.000000
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0001_initial_stratos_schema"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "roles",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("code", sa.String(length=32), nullable=False),
        sa.Column("name", sa.String(length=64), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_roles_code", "roles", ["code"], unique=True)

    op.create_table(
        "companies",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("ticker", sa.String(length=16), nullable=False),
        sa.Column("sector", sa.String(length=80), nullable=False),
        sa.Column("headquarters", sa.String(length=100), nullable=False),
        sa.Column("is_primary", sa.Boolean(), nullable=False),
        sa.Column("brand_color", sa.String(length=16), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_companies_slug", "companies", ["slug"], unique=True)

    op.create_table(
        "macro_indicators",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("period_date", sa.Date(), nullable=False),
        sa.Column("series_code", sa.String(length=32), nullable=False),
        sa.Column("indicator_name", sa.String(length=120), nullable=False),
        sa.Column("value", sa.Float(), nullable=False),
        sa.Column("unit", sa.String(length=32), nullable=False),
        sa.Column("source", sa.String(length=48), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("period_date", "series_code", name="uq_macro_period_series"),
    )
    op.create_index("ix_macro_indicators_period_date", "macro_indicators", ["period_date"], unique=False)
    op.create_index("ix_macro_indicators_series_code", "macro_indicators", ["series_code"], unique=False)

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("role_id", sa.Integer(), nullable=False),
        sa.Column("email", sa.String(length=160), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("department", sa.String(length=100), nullable=False),
        sa.Column("preferred_locale", sa.String(length=8), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["role_id"], ["roles.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_index("ix_users_role_id", "users", ["role_id"], unique=False)

    op.create_table(
        "financial_records",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.Integer(), nullable=False),
        sa.Column("imported_by_id", sa.Integer(), nullable=True),
        sa.Column("period_date", sa.Date(), nullable=False),
        sa.Column("region", sa.String(length=48), nullable=False),
        sa.Column("product_line", sa.String(length=64), nullable=False),
        sa.Column("revenue_actual", sa.Float(), nullable=False),
        sa.Column("revenue_plan", sa.Float(), nullable=False),
        sa.Column("cogs", sa.Float(), nullable=False),
        sa.Column("opex", sa.Float(), nullable=False),
        sa.Column("ebitda", sa.Float(), nullable=False),
        sa.Column("net_profit_actual", sa.Float(), nullable=False),
        sa.Column("net_profit_plan", sa.Float(), nullable=False),
        sa.Column("operating_cash_flow", sa.Float(), nullable=False),
        sa.Column("sales_volume", sa.Integer(), nullable=False),
        sa.Column("market_share_pct", sa.Float(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["imported_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "company_id",
            "period_date",
            "region",
            "product_line",
            name="uq_fin_segment_period",
        ),
    )
    op.create_index("ix_financial_records_company_id", "financial_records", ["company_id"], unique=False)
    op.create_index("ix_financial_records_period_date", "financial_records", ["period_date"], unique=False)
    op.create_index(
        "ix_financial_records_product_line", "financial_records", ["product_line"], unique=False
    )
    op.create_index("ix_financial_records_region", "financial_records", ["region"], unique=False)

    op.create_table(
        "alert_thresholds",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.Integer(), nullable=True),
        sa.Column("updated_by_id", sa.Integer(), nullable=True),
        sa.Column("metric_key", sa.String(length=64), nullable=False),
        sa.Column("warn_value", sa.Float(), nullable=False),
        sa.Column("critical_value", sa.Float(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["updated_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("company_id", "metric_key", name="uq_threshold_company_metric"),
    )

    op.create_table(
        "anomalies",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.Integer(), nullable=False),
        sa.Column("financial_record_id", sa.Integer(), nullable=True),
        sa.Column("assigned_to_id", sa.Integer(), nullable=True),
        sa.Column("period_date", sa.Date(), nullable=False),
        sa.Column("region", sa.String(length=48), nullable=False),
        sa.Column("product_line", sa.String(length=64), nullable=False),
        sa.Column("metric_name", sa.String(length=64), nullable=False),
        sa.Column("actual_value", sa.Float(), nullable=False),
        sa.Column("expected_value", sa.Float(), nullable=False),
        sa.Column("anomaly_score", sa.Float(), nullable=False),
        sa.Column("detection_method", sa.String(length=32), nullable=False),
        sa.Column("severity", sa.String(length=16), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("resolution_notes", sa.Text(), nullable=False),
        sa.Column("detected_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["assigned_to_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["financial_record_id"], ["financial_records.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_anomalies_company_id", "anomalies", ["company_id"], unique=False)
    op.create_index("ix_anomalies_period_date", "anomalies", ["period_date"], unique=False)
    op.create_index("ix_anomalies_severity", "anomalies", ["severity"], unique=False)
    op.create_index("ix_anomalies_status", "anomalies", ["status"], unique=False)

    op.create_table(
        "forecast_runs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.Integer(), nullable=False),
        sa.Column("created_by_id", sa.Integer(), nullable=True),
        sa.Column("target_metric", sa.String(length=48), nullable=False),
        sa.Column("model_name", sa.String(length=64), nullable=False),
        sa.Column("horizon_months", sa.Integer(), nullable=False),
        sa.Column("mape", sa.Float(), nullable=False),
        sa.Column("mae", sa.Float(), nullable=False),
        sa.Column("r2_score", sa.Float(), nullable=False),
        sa.Column("feature_importances_json", sa.Text(), nullable=False),
        sa.Column("predictions_json", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_forecast_runs_company_id", "forecast_runs", ["company_id"], unique=False)
    op.create_index("ix_forecast_runs_target_metric", "forecast_runs", ["target_metric"], unique=False)

    op.create_table(
        "scenarios",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.Integer(), nullable=False),
        sa.Column("created_by_id", sa.Integer(), nullable=True),
        sa.Column("name", sa.String(length=140), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("horizon_months", sa.Integer(), nullable=False),
        sa.Column("price_change_pct", sa.Float(), nullable=False),
        sa.Column("marketing_change_pct", sa.Float(), nullable=False),
        sa.Column("cost_efficiency_pct", sa.Float(), nullable=False),
        sa.Column("rate_shock_bps", sa.Float(), nullable=False),
        sa.Column("inflation_shock_pct", sa.Float(), nullable=False),
        sa.Column("competitor_aggression_pct", sa.Float(), nullable=False),
        sa.Column("baseline_totals_json", sa.Text(), nullable=False),
        sa.Column("projected_totals_json", sa.Text(), nullable=False),
        sa.Column("breakeven_risk_level", sa.String(length=24), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_scenarios_company_id", "scenarios", ["company_id"], unique=False)

    op.create_table(
        "reports",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.Integer(), nullable=False),
        sa.Column("scenario_id", sa.Integer(), nullable=True),
        sa.Column("author_id", sa.Integer(), nullable=True),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("executive_summary", sa.Text(), nullable=False),
        sa.Column("content_markdown", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["author_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["scenario_id"], ["scenarios.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_reports_company_id", "reports", ["company_id"], unique=False)

    op.create_table(
        "audit_logs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("actor_id", sa.Integer(), nullable=True),
        sa.Column("action", sa.String(length=64), nullable=False),
        sa.Column("entity_type", sa.String(length=64), nullable=False),
        sa.Column("entity_id", sa.String(length=64), nullable=False),
        sa.Column("details_json", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["actor_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_audit_logs_action", "audit_logs", ["action"], unique=False)
    op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_audit_logs_created_at", table_name="audit_logs")
    op.drop_index("ix_audit_logs_action", table_name="audit_logs")
    op.drop_table("audit_logs")

    op.drop_index("ix_reports_company_id", table_name="reports")
    op.drop_table("reports")

    op.drop_index("ix_scenarios_company_id", table_name="scenarios")
    op.drop_table("scenarios")

    op.drop_index("ix_forecast_runs_target_metric", table_name="forecast_runs")
    op.drop_index("ix_forecast_runs_company_id", table_name="forecast_runs")
    op.drop_table("forecast_runs")

    op.drop_index("ix_anomalies_status", table_name="anomalies")
    op.drop_index("ix_anomalies_severity", table_name="anomalies")
    op.drop_index("ix_anomalies_period_date", table_name="anomalies")
    op.drop_index("ix_anomalies_company_id", table_name="anomalies")
    op.drop_table("anomalies")

    op.drop_table("alert_thresholds")

    op.drop_index("ix_financial_records_region", table_name="financial_records")
    op.drop_index("ix_financial_records_product_line", table_name="financial_records")
    op.drop_index("ix_financial_records_period_date", table_name="financial_records")
    op.drop_index("ix_financial_records_company_id", table_name="financial_records")
    op.drop_table("financial_records")

    op.drop_index("ix_users_role_id", table_name="users")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")

    op.drop_index("ix_macro_indicators_series_code", table_name="macro_indicators")
    op.drop_index("ix_macro_indicators_period_date", table_name="macro_indicators")
    op.drop_table("macro_indicators")

    op.drop_index("ix_companies_slug", table_name="companies")
    op.drop_table("companies")

    op.drop_index("ix_roles_code", table_name="roles")
    op.drop_table("roles")
