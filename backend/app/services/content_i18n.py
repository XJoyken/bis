"""Bilingual content localization helpers for dynamic and seeded domain records."""

from __future__ import annotations

import re
from typing import Literal

SupportedLocale = Literal["en", "ru"]

REGION_TRANSLATIONS_RU: dict[str, str] = {
    "North America": "Северная Америка",
    "Europe": "Европа",
    "APAC": "Азиатско-Тихоокеанский регион",
}

PRODUCT_LINE_TRANSLATIONS_RU: dict[str, str] = {
    "Enterprise Cloud": "Корпоративное облако",
    "Analytics Suite": "Аналитическая платформа",
    "Edge Devices": "Периферийные устройства",
}

SEEDED_ANOMALY_TITLES_RU: dict[str, str] = {
    "Europe Edge Devices Margin Compression & Cash Stress": (
        "Европа — Периферийные устройства: сжатие маржи и давление на денежный поток"
    ),
    "APAC Analytics Suite Q1 Plan Shortfall (-21%)": (
        "Азиатско-Тихоокеанский регион — Аналитическая платформа: отставание от плана в 1 кв. (-21%)"
    ),
    "North America Cloud Q4 Cash Conversion Dip": (
        "Северная Америка — Корпоративное облако: спад конверсии денежного потока в 4 кв."
    ),
    "Component Supply Bottleneck in Europe Hardware": (
        "Дефицит поставок комплектующих для оборудования в Европе"
    ),
    "Competitor Vanguard Tech Hardware Share Drop": (
        "Снижение доли конкурента Vanguard Tech в сегменте оборудования"
    ),
    "Horizon Systems APAC Cloud Slowdown": (
        "Замедление облачного сегмента Horizon Systems в Азиатско-Тихоокеанском регионе"
    ),
}

SEEDED_ANOMALY_SUMMARIES_RU: dict[str, str] = {
    (
        "COGS surged +28% above baseline while revenue missed plan by 26%, "
        "compressing EBITDA margin and cutting operating cash flow nearly in half."
    ): (
        "Себестоимость выросла на +28% выше базового уровня, а выручка отстала от плана на 26%, "
        "что сжало маржу EBITDA и сократило операционный денежный поток почти вдвое."
    ),
    (
        "Enterprise renewal delays in APAC reduced Analytics Suite revenue 21% below plan "
        "with concurrent market-share pullback."
    ): (
        "Задержки продления корпоративных контрактов в Азиатско-Тихоокеанском регионе снизили "
        "выручку сегмента «Аналитическая платформа» на 21% ниже плана с одновременным "
        "сокращением доли рынка."
    ),
    (
        "Receivables stretch and cloud infrastructure cost spike drove a -2.4 sigma drop "
        "in operating cash flow."
    ): (
        "Рост дебиторской задолженности и скачок затрат на облачную инфраструктуру привели "
        "к падению операционного денежного потока на -2.4 сигма."
    ),
    (
        "Temporary component tariff pressure increased hardware COGS; mitigated via Q3 "
        "dual-sourcing renegotiation."
    ): (
        "Временное тарифное давление на комплектующие повысило себестоимость оборудования; "
        "риск устранён в 3 кв. за счёт пересмотра контрактов и перехода на двойное снабжение."
    ),
    (
        "Vanguard Tech experienced an 18% revenue dip in North America Edge Devices — "
        "potential capture window for Apex Dynamics."
    ): (
        "У Vanguard Tech зафиксировано падение выручки на 18% в сегменте «Периферийные устройства» "
        "(Северная Америка) — потенциальное окно возможностей для Apex Dynamics."
    ),
    (
        "Competitor seasonal pipeline pushout observed across APAC cloud contracts; "
        "monitored for pricing impact."
    ): (
        "Наблюдается сезонный перенос сделок по облачным контрактам конкурента "
        "в Азиатско-Тихоокеанском регионе; ведётся мониторинг влияния на ценообразование."
    ),
}

DEFAULT_RESOLUTION_NOTES_RU: dict[str, str] = {
    "Supplier contracts renegotiated in Q3 2025.": (
        "Контракты с поставщиками пересмотрены в 3 кв. 2025 года."
    ),
}

# Compiled regex patterns for dynamically generated anomaly titles (Rules 1-5)
_RE_TITLE_REVENUE_SHORTFALL = re.compile(
    r"^(?P<segment>.+?)\s+Revenue Plan (?:Shortfall|Miss)\s+\((?P<pct>[-+]?\d+(?:\.\d+)?)%\)$"
)
_RE_TITLE_EBITDA_COMPRESSION = re.compile(
    r"^(?P<segment>.+?)\s+EBITDA Margin (?P<kind>Compression|Dip)\s+\((?P<pct>[-+]?\d+(?:\.\d+)?)%\)$"
)
_RE_TITLE_OCF_STRESS = re.compile(
    r"^(?P<segment>.+?)\s+Operating Cash Flow (?P<kind>Stress|Anomaly)\s+"
    r"\((?P<z>[-+]?\d+(?:\.\d+)?)\s+sigma\)$"
)
_RE_TITLE_SHARE_EROSION = re.compile(
    r"^(?P<segment>.+?)\s+Market Share Erosion\s+\((?P<pp>[-+]?\d+(?:\.\d+)?)\s+pp\)$"
)
_RE_TITLE_SHARE_PULLBACK = re.compile(
    r"^(?P<segment>.+?)\s+Market Share Pullback\s+\((?P<pp>[-+]?\d+(?:\.\d+)?)\s+pp\)$"
)
_RE_TITLE_MULTIVARIATE = re.compile(
    r"^(?P<segment>.+?)\s+Multivariate Risk Outlier$"
)

# Compiled regex patterns for dynamically generated anomaly summaries (Rules 1-5)
_RE_SUMMARY_REVENUE_SHORTFALL = re.compile(
    r"^Actual revenue \(\$(?P<actual>[-+]?\d+(?:\.\d+)?)M\) missed plan "
    r"\(\$(?P<plan>[-+]?\d+(?:\.\d+)?)M\) by (?P<pct>\d+(?:\.\d+)?)% in "
    r"(?P<period>\d{4}-\d{2}), breaching the (?P<level>critical|warning) threshold\.$"
)
_RE_SUMMARY_EBITDA_COMPRESSION = re.compile(
    r"^EBITDA margin fell to (?P<actual>[-+]?\d+(?:\.\d+)?)% versus 6-month baseline "
    r"(?P<baseline>[-+]?\d+(?:\.\d+)?)% in (?P<period>\d{4}-\d{2}) due to cost pressure "
    r"and revenue softness\.$"
)
_RE_SUMMARY_OCF_STRESS = re.compile(
    r"^Operating cash flow dropped to \$(?P<actual>[-+]?\d+(?:\.\d+)?)M against a "
    r"plan-adjusted 6-month baseline of \$(?P<baseline>[-+]?\d+(?:\.\d+)?)M "
    r"\(Z-score (?P<z>[-+]?\d+(?:\.\d+)?)\)\.$"
)
_RE_SUMMARY_SHARE_EROSION = re.compile(
    r"^Segment market share declined to (?P<actual>[-+]?\d+(?:\.\d+)?)% versus 6-month "
    r"average (?P<avg>[-+]?\d+(?:\.\d+)?)% \((?P<pp>[-+]?\d+(?:\.\d+)?) pp\) in "
    r"(?P<period>\d{4}-\d{2})\.$"
)
_RE_SUMMARY_SHARE_PULLBACK = re.compile(
    r"^Market share dipped to (?P<actual>[-+]?\d+(?:\.\d+)?)% versus 6-month rolling "
    r"mean (?P<avg>[-+]?\d+(?:\.\d+)?)% \(Z-score (?P<z>[-+]?\d+(?:\.\d+)?)\)\.$"
)
_RE_SUMMARY_MULTIVARIATE = re.compile(
    r"^IsolationForest detected a multi-metric deterioration in (?P<period>\d{4}-\d{2}): "
    r"revenue variance (?P<rev>[-+]?\d+(?:\.\d+)?)%, EBITDA margin "
    r"(?P<ebitda>[-+]?\d+(?:\.\d+)?)%, and cash-flow shift (?P<ocf>[-+]?\d+(?:\.\d+)?)%\.$"
)


def localize_region(region: str, locale: SupportedLocale) -> str:
    """Translate a canonical region name into the requested locale."""
    if locale != "ru":
        return region
    return REGION_TRANSLATIONS_RU.get(region, region)


def localize_product_line(product_line: str, locale: SupportedLocale) -> str:
    """Translate a canonical product line name into the requested locale."""
    if locale != "ru":
        return product_line
    return PRODUCT_LINE_TRANSLATIONS_RU.get(product_line, product_line)


def _localize_segment_prefix(segment: str, locale: SupportedLocale) -> str:
    """Translate a '{region} {product_line}' prefix cleanly for localized titles."""
    if locale != "ru":
        return segment
    for region in sorted(REGION_TRANSLATIONS_RU, key=len, reverse=True):
        prefix = f"{region} "
        if segment.startswith(prefix):
            product_line = segment[len(prefix) :].strip()
            return f"{localize_region(region, locale)} — {localize_product_line(product_line, locale)}"
    for product in sorted(PRODUCT_LINE_TRANSLATIONS_RU, key=len, reverse=True):
        suffix = f" {product}"
        if segment.endswith(suffix):
            region = segment[: -len(suffix)].strip()
            return f"{localize_region(region, locale)} — {localize_product_line(product, locale)}"
    return segment


def localize_anomaly_title(title: str, locale: SupportedLocale) -> str:
    """Localize seeded or dynamically scanned anomaly titles."""
    if locale != "ru" or not title:
        return title

    if title in SEEDED_ANOMALY_TITLES_RU:
        return SEEDED_ANOMALY_TITLES_RU[title]

    if match := _RE_TITLE_REVENUE_SHORTFALL.match(title):
        seg = _localize_segment_prefix(match.group("segment"), locale)
        return f"{seg}: отставание выручки от плана ({match.group('pct')}%)"

    if match := _RE_TITLE_EBITDA_COMPRESSION.match(title):
        seg = _localize_segment_prefix(match.group("segment"), locale)
        label = "сжатие маржи EBITDA" if match.group("kind") == "Compression" else "снижение маржи EBITDA"
        return f"{seg}: {label} ({match.group('pct')}%)"

    if match := _RE_TITLE_OCF_STRESS.match(title):
        seg = _localize_segment_prefix(match.group("segment"), locale)
        label = (
            "стресс операционного денежного потока"
            if match.group("kind") == "Stress"
            else "аномалия операционного денежного потока"
        )
        return f"{seg}: {label} ({match.group('z')} сигма)"

    if match := _RE_TITLE_SHARE_EROSION.match(title):
        seg = _localize_segment_prefix(match.group("segment"), locale)
        return f"{seg}: эрозия доли рынка ({match.group('pp')} п.п.)"

    if match := _RE_TITLE_SHARE_PULLBACK.match(title):
        seg = _localize_segment_prefix(match.group("segment"), locale)
        return f"{seg}: снижение доли рынка ({match.group('pp')} п.п.)"

    if match := _RE_TITLE_MULTIVARIATE.match(title):
        seg = _localize_segment_prefix(match.group("segment"), locale)
        return f"{seg}: многофакторный риск-выброс"

    return title


def localize_anomaly_summary(summary: str, locale: SupportedLocale) -> str:
    """Localize seeded or dynamically scanned anomaly summaries."""
    if locale != "ru" or not summary:
        return summary

    if summary in SEEDED_ANOMALY_SUMMARIES_RU:
        return SEEDED_ANOMALY_SUMMARIES_RU[summary]

    if match := _RE_SUMMARY_REVENUE_SHORTFALL.match(summary):
        level_ru = "критический" if match.group("level") == "critical" else "предупредительный"
        return (
            f"Фактическая выручка (${match.group('actual')}M) отстала от плана "
            f"(${match.group('plan')}M) на {match.group('pct')}% в {match.group('period')}, "
            f"превысив {level_ru} порог."
        )

    if match := _RE_SUMMARY_EBITDA_COMPRESSION.match(summary):
        return (
            f"Маржа EBITDA снизилась до {match.group('actual')}% при базовом 6-месячном уровне "
            f"{match.group('baseline')}% в {match.group('period')} на фоне роста затрат "
            f"и ослабления выручки."
        )

    if match := _RE_SUMMARY_OCF_STRESS.match(summary):
        return (
            f"Операционный денежный поток снизился до ${match.group('actual')}M "
            f"при скорректированном на план 6-месячном базовом уровне "
            f"${match.group('baseline')}M (Z-score {match.group('z')})."
        )

    if match := _RE_SUMMARY_SHARE_EROSION.match(summary):
        return (
            f"Доля рынка сегмента сократилась до {match.group('actual')}% против среднего "
            f"за 6 мес. {match.group('avg')}% ({match.group('pp')} п.п.) в {match.group('period')}."
        )

    if match := _RE_SUMMARY_SHARE_PULLBACK.match(summary):
        return (
            f"Доля рынка снизилась до {match.group('actual')}% при скользящем 6-месячном "
            f"среднем {match.group('avg')}% (Z-score {match.group('z')})."
        )

    if match := _RE_SUMMARY_MULTIVARIATE.match(summary):
        return (
            f"Модель IsolationForest выявила комплексное ухудшение показателей в "
            f"{match.group('period')}: отклонение выручки {match.group('rev')}%, "
            f"маржа EBITDA {match.group('ebitda')}%, изменение денежного потока "
            f"{match.group('ocf')}%."
        )

    return summary


def localize_resolution_notes(resolution_notes: str, locale: SupportedLocale) -> str:
    """Localize known seeded resolution notes while preserving custom analyst text untouched."""
    if locale != "ru" or not resolution_notes:
        return resolution_notes
    return DEFAULT_RESOLUTION_NOTES_RU.get(resolution_notes, resolution_notes)


def localize_anomaly_fields(
    title: str,
    summary: str,
    resolution_notes: str,
    locale: SupportedLocale,
) -> tuple[str, str, str]:
    """Localize an anomaly's user-facing text fields for the requested locale."""
    if locale != "ru":
        return title, summary, resolution_notes
    return (
        localize_anomaly_title(title, locale),
        localize_anomaly_summary(summary, locale),
        localize_resolution_notes(resolution_notes, locale),
    )
