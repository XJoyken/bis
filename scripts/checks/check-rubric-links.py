#!/usr/bin/env python3
"""Verify context line budgets, SKILL.md frontmatter, exact-case doc links, and Mermaid rubric diagrams."""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path, PurePosixPath
from urllib.parse import unquote

REPO_ROOT = Path(__file__).resolve().parents[2]

LINE_BUDGETS = {
    "AGENTS.md": 120,
    "docs/handoff/STATUS.md": 60,
}

REQUIRED_FILES = [
    "AGENTS.md",
    ".codex/config.toml",
    ".github/workflows/ci.yml",
    ".github/PULL_REQUEST_TEMPLATE.md",
    "docs/exam/RUBRIC_CHECKLIST.md",
    "docs/exam/REFERENCE_TOPICS.md",
    "docs/specs/PRD.md",
    "docs/specs/FEATURE_SPEC_TEMPLATE.md",
    "docs/architecture/ER_DIAGRAM.md",
    "docs/architecture/USE_CASE_DIAGRAM.md",
    "docs/architecture/RBAC_MATRIX.md",
    "docs/architecture/DECISIONS.md",
    "docs/plans/PLAN_TEMPLATE.md",
    "docs/presentation/SLIDE_DECK_MAP.md",
    "docs/handoff/STATUS.md",
]

LINK_RE = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
SKILL_NAME_RE = re.compile(r"^[a-z0-9][a-z0-9-]{1,62}$")


def exists_exact_case(target: Path) -> bool:
    try:
        rel = target.resolve().relative_to(REPO_ROOT.resolve())
    except ValueError:
        return target.exists()
    # Note: Path.resolve() on macOS returns canonical filesystem casing!
    # Comparing requested parts against resolved parts catches case mismatches immediately.
    req_norm = Path(os.path.normpath(str(target)))
    try:
        req_rel = req_norm.relative_to(REPO_ROOT)
    except ValueError:
        return False
    if not target.exists():
        return False
    return req_rel.parts == rel.parts


def strip_fenced_code(md: str) -> str:
    out: list[str] = []
    in_fence = False
    for line in md.splitlines():
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
            continue
        if not in_fence:
            out.append(line)
    return "\n".join(out)


def check_budgets_and_required(errors: list[str]) -> None:
    for rel in REQUIRED_FILES:
        p = REPO_ROOT / rel
        if not p.exists():
            errors.append(f"missing required workspace file: {rel}")

    for rel, limit in LINE_BUDGETS.items():
        p = REPO_ROOT / rel
        if p.is_file():
            count = len(p.read_text(encoding="utf-8").splitlines())
            if count > limit:
                errors.append(f"{rel}: {count} lines exceeds strict context budget ({limit} lines)")


def check_skills(errors: list[str]) -> int:
    skills_dir = REPO_ROOT / ".agents" / "skills"
    if not skills_dir.is_dir():
        errors.append("missing .agents/skills directory")
        return 0

    skill_folders = sorted(p for p in skills_dir.iterdir() if p.is_dir() and not p.name.startswith("."))
    if not skill_folders:
        errors.append(".agents/skills contains 0 skills")
        return 0

    for folder in skill_folders:
        skill_md = folder / "SKILL.md"
        if not skill_md.is_file():
            errors.append(f".agents/skills/{folder.name}: missing SKILL.md")
            continue
        lines = skill_md.read_text(encoding="utf-8").splitlines()
        if len(lines) > 160:
            errors.append(f"{skill_md.relative_to(REPO_ROOT)}: {len(lines)} lines exceeds 160-line lean skill cap")
        if not lines or lines[0].strip() != "---":
            errors.append(f"{skill_md.relative_to(REPO_ROOT)}: missing opening YAML frontmatter '---'")
            continue
        end_idx = next((i for i in range(1, len(lines)) if lines[i].strip() == "---"), None)
        if end_idx is None:
            errors.append(f"{skill_md.relative_to(REPO_ROOT)}: unclosed YAML frontmatter")
            continue
        fm = "\n".join(lines[1:end_idx])
        m_name = re.search(r"^name:\s*(.+)$", fm, re.MULTILINE)
        m_desc = re.search(r"^description:\s*(.+)$", fm, re.MULTILINE)
        if not m_name:
            errors.append(f"{skill_md.relative_to(REPO_ROOT)}: frontmatter missing 'name'")
        else:
            name_val = m_name.group(1).strip().strip("'\"")
            if name_val != folder.name:
                errors.append(
                    f"{skill_md.relative_to(REPO_ROOT)}: frontmatter name '{name_val}' != folder '{folder.name}'"
                )
            if not SKILL_NAME_RE.match(name_val):
                errors.append(f"{skill_md.relative_to(REPO_ROOT)}: invalid skill name '{name_val}'")
        if not m_desc or len(m_desc.group(1).strip()) < 15:
            errors.append(f"{skill_md.relative_to(REPO_ROOT)}: frontmatter 'description' missing or too short")
        elif "<" in m_desc.group(1) or ">" in m_desc.group(1):
            errors.append(f"{skill_md.relative_to(REPO_ROOT)}: frontmatter 'description' must not contain '<' or '>'")

    return len(skill_folders)


def check_markdown_links(errors: list[str]) -> None:
    md_files: list[Path] = []
    for root_md in ("AGENTS.md", "README.md", "CONTRIBUTING.md"):
        p = REPO_ROOT / root_md
        if p.is_file():
            md_files.append(p)
    for sub in ("docs", ".agents/skills"):
        base = REPO_ROOT / sub
        if base.is_dir():
            md_files.extend(sorted(base.rglob("*.md")))

    for md_path in md_files:
        cleaned = strip_fenced_code(md_path.read_text(encoding="utf-8"))
        for match in LINK_RE.finditer(cleaned):
            raw_target = match.group(1).strip()
            if not raw_target or raw_target.startswith(("#", "http://", "https://", "mailto:")):
                continue
            target_no_anchor = unquote(raw_target.split("#", 1)[0].strip())
            if not target_no_anchor or "<" in target_no_anchor or ">" in target_no_anchor:
                continue
            resolved = md_path.parent / PurePosixPath(target_no_anchor)
            if not exists_exact_case(resolved):
                rel_src = md_path.relative_to(REPO_ROOT).as_posix()
                errors.append(f"{rel_src}: broken or case-mismatched link '{raw_target}'")


def extract_mermaid_blocks(text: str) -> list[str]:
    return re.findall(r"```mermaid\s*\n(.*?)```", text, flags=re.DOTALL)


def check_diagrams(errors: list[str]) -> None:
    # ER Diagram (PRES-07: >= 5 entities, PK & FK)
    er_path = REPO_ROOT / "docs/architecture/ER_DIAGRAM.md"
    if er_path.is_file():
        er_text = er_path.read_text(encoding="utf-8")
        is_active = bool(re.search(r"Document Status:\*\*\s*`ACTIVE`", er_text))
        blocks = extract_mermaid_blocks(er_text)
        if not blocks or "erDiagram" not in blocks[0]:
            errors.append("docs/architecture/ER_DIAGRAM.md: missing Mermaid 'erDiagram' block")
        else:
            b = blocks[0]
            entities = re.findall(r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*\{", b, flags=re.MULTILINE)
            if len(entities) < 5:
                errors.append(f"docs/architecture/ER_DIAGRAM.md: found {len(entities)} entities; PRES-07 requires >= 5")
            if not re.search(r"\bPK\b", b) or not re.search(r"\bFK\b", b):
                errors.append("docs/architecture/ER_DIAGRAM.md: PRES-07 requires explicit PK and FK annotations")
            if is_active and any(e.upper().startswith("DOMAIN_ENTITY_") for e in entities):
                errors.append("docs/architecture/ER_DIAGRAM.md: status is ACTIVE but placeholder DOMAIN_ENTITY_* remains")

    # Use-Case Diagram (PRES-06: >= 3 actors, >= 5 use cases)
    uc_path = REPO_ROOT / "docs/architecture/USE_CASE_DIAGRAM.md"
    if uc_path.is_file():
        uc_text = uc_path.read_text(encoding="utf-8")
        blocks = extract_mermaid_blocks(uc_text)
        if not blocks or "flowchart" not in blocks[0]:
            errors.append("docs/architecture/USE_CASE_DIAGRAM.md: missing Mermaid 'flowchart' block")
        else:
            b = blocks[0]
            actors = set(re.findall(r"\bACT_[A-Z0-9_]+\b", b))
            use_cases = set(re.findall(r"\bUC_[A-Z0-9_]+\b", b))
            if len(actors) < 3:
                errors.append(f"docs/architecture/USE_CASE_DIAGRAM.md: found {len(actors)} ACT_* actors; PRES-06 requires >= 3")
            if len(use_cases) < 5:
                errors.append(
                    f"docs/architecture/USE_CASE_DIAGRAM.md: found {len(use_cases)} UC_* use cases; PRES-06 requires >= 5"
                )


def main() -> int:
    errors: list[str] = []
    check_budgets_and_required(errors)
    skill_count = check_skills(errors)
    check_markdown_links(errors)
    check_diagrams(errors)

    if errors:
        print("[FAIL] check-rubric-links:")
        for e in errors:
            print(f"  - {e}")
        return 1

    agents_lines = len((REPO_ROOT / "AGENTS.md").read_text(encoding="utf-8").splitlines())
    status_lines = len((REPO_ROOT / "docs/handoff/STATUS.md").read_text(encoding="utf-8").splitlines())
    print(
        f"[PASS] check-rubric-links: AGENTS.md={agents_lines}/120 lines, "
        f"STATUS.md={status_lines}/60 lines, {skill_count} skills valid, links & Mermaid diagrams verified."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
