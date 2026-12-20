"""Validated analyst CSV financial dataset importer with idempotent upsert & audit logging."""

from __future__ import annotations

import csv
import io
import json
import math
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.entities import AuditLog, Company, FinancialRecord
from app.schemas.reports import CsvImportResponse

REQUIRED_CSV_COLUMNS: tuple[str, ...] = (
    "company_slug",
    "period_date",
    "region",
    "product_line",
    "revenue_actual",
    "revenue_plan",
    "cogs",
    "opex",
    "ebitda",
    "net_profit_actual",
    "net_profit_plan",
    "operating_cash_flow",
    "sales_volume",
    "market_share_pct",
)

FLOAT_FIELDS: tuple[str, ...] = (
    "revenue_actual",
    "revenue_plan",
    "cogs",
    "opex",
    "ebitda",
    "net_profit_actual",
    "net_profit_plan",
    "operating_cash_flow",
    "market_share_pct",
)

NON_NEGATIVE_FIELDS: set[str] = {"revenue_actual", "revenue_plan", "cogs", "opex"}


def _parse_float(raw: str, field_name: str) -> float:
    cleaned = raw.strip()
    if not cleaned:
        raise ValueError(f"missing value for '{field_name}'")
    try:
        value = float(cleaned)
    except ValueError as exc:
        raise ValueError(f"invalid number for '{field_name}': '{cleaned}'") from exc
    if not math.isfinite(value):
        raise ValueError(f"non-finite number for '{field_name}'")
    if field_name in NON_NEGATIVE_FIELDS and value < 0:
        raise ValueError(f"'{field_name}' must be >= 0 (got {value})")
    if field_name == "market_share_pct" and not (0.0 <= value <= 100.0):
        raise ValueError(f"'market_share_pct' must be between 0 and 100 (got {value})")
    return round(value, 4)


def _parse_int(raw: str, field_name: str) -> int:
    cleaned = raw.strip()
    if not cleaned:
        raise ValueError(f"missing value for '{field_name}'")
    try:
        value = int(cleaned)
    except ValueError as exc:
        raise ValueError(f"invalid integer for '{field_name}': '{cleaned}'") from exc
    if value < 0:
        raise ValueError(f"'{field_name}' must be >= 0 (got {value})")
    return value


def import_financial_csv(
    db: Session,
    *,
    raw_bytes: bytes,
    filename: str,
    actor_id: int,
) -> CsvImportResponse:
    """Validate and idempotently upsert financial CSV rows into financial_records."""
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded CSV file is empty.",
        )

    try:
        decoded = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file must be valid UTF-8 text.",
        ) from exc

    reader = csv.DictReader(io.StringIO(decoded))
    if not reader.fieldnames:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV header row is missing.",
        )

    normalized_headers = [h.strip() for h in reader.fieldnames if h is not None]
    reader.fieldnames = normalized_headers
    missing_columns = [col for col in REQUIRED_CSV_COLUMNS if col not in normalized_headers]
    if missing_columns:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Missing required CSV columns: {', '.join(missing_columns)}",
        )

    companies_by_slug: dict[str, Company] = {
        comp.slug: comp for comp in db.query(Company).all()
    }

    inserted = 0
    updated = 0
    rejected_rows = 0
    errors: list[str] = []

    # Cache already-touched records in this upload to handle duplicate segment keys within the same CSV
    batch_cache: dict[tuple[int, date, str, str], FinancialRecord] = {}

    for row_idx, row in enumerate(reader, start=2):
        # Skip completely blank trailing lines
        if all((val is None or str(val).strip() == "") for val in row.values()):
            continue

        row_errors: list[str] = []
        slug = (row.get("company_slug") or "").strip()
        company = companies_by_slug.get(slug)
        if company is None:
            row_errors.append(f"unknown company_slug '{slug}'")

        raw_date = (row.get("period_date") or "").strip()
        parsed_date: date | None = None
        try:
            parsed_date = date.fromisoformat(raw_date)
        except ValueError:
            row_errors.append(f"invalid period_date '{raw_date}' (expected YYYY-MM-DD)")

        region = (row.get("region") or "").strip()
        if not region or len(region) > 48:
            row_errors.append("invalid or empty 'region'")

        product_line = (row.get("product_line") or "").strip()
        if not product_line or len(product_line) > 64:
            row_errors.append("invalid or empty 'product_line'")

        parsed_floats: dict[str, float] = {}
        for field_name in FLOAT_FIELDS:
            try:
                parsed_floats[field_name] = _parse_float(row.get(field_name) or "", field_name)
            except ValueError as exc:
                row_errors.append(str(exc))

        parsed_volume: int | None = None
        try:
            parsed_volume = _parse_int(row.get("sales_volume") or "", "sales_volume")
        except ValueError as exc:
            row_errors.append(str(exc))

        if row_errors or company is None or parsed_date is None or parsed_volume is None:
            rejected_rows += 1
            errors.append(f"Row {row_idx}: {'; '.join(row_errors)}")
            continue

        key = (company.id, parsed_date, region, product_line)
        existing = batch_cache.get(key)
        if existing is None:
            existing = (
                db.query(FinancialRecord)
                .filter(
                    FinancialRecord.company_id == company.id,
                    FinancialRecord.period_date == parsed_date,
                    FinancialRecord.region == region,
                    FinancialRecord.product_line == product_line,
                )
                .first()
            )

        if existing is not None:
            existing.imported_by_id = actor_id
            existing.revenue_actual = parsed_floats["revenue_actual"]
            existing.revenue_plan = parsed_floats["revenue_plan"]
            existing.cogs = parsed_floats["cogs"]
            existing.opex = parsed_floats["opex"]
            existing.ebitda = parsed_floats["ebitda"]
            existing.net_profit_actual = parsed_floats["net_profit_actual"]
            existing.net_profit_plan = parsed_floats["net_profit_plan"]
            existing.operating_cash_flow = parsed_floats["operating_cash_flow"]
            existing.sales_volume = parsed_volume
            existing.market_share_pct = parsed_floats["market_share_pct"]
            batch_cache[key] = existing
            updated += 1
        else:
            rec = FinancialRecord(
                company_id=company.id,
                imported_by_id=actor_id,
                period_date=parsed_date,
                region=region,
                product_line=product_line,
                revenue_actual=parsed_floats["revenue_actual"],
                revenue_plan=parsed_floats["revenue_plan"],
                cogs=parsed_floats["cogs"],
                opex=parsed_floats["opex"],
                ebitda=parsed_floats["ebitda"],
                net_profit_actual=parsed_floats["net_profit_actual"],
                net_profit_plan=parsed_floats["net_profit_plan"],
                operating_cash_flow=parsed_floats["operating_cash_flow"],
                sales_volume=parsed_volume,
                market_share_pct=parsed_floats["market_share_pct"],
            )
            db.add(rec)
            batch_cache[key] = rec
            inserted += 1

    db.add(
        AuditLog(
            actor_id=actor_id,
            action="CSV_IMPORT",
            entity_type="financial_record",
            entity_id=filename[:64],
            details_json=json.dumps(
                {
                    "filename": filename,
                    "inserted": inserted,
                    "updated": updated,
                    "rejected_rows": rejected_rows,
                }
            ),
        )
    )
    db.commit()

    return CsvImportResponse(
        inserted=inserted,
        updated=updated,
        rejected_rows=rejected_rows,
        errors=errors,
    )
