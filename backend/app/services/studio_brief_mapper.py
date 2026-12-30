"""
Pure deterministic mapper converting persisted BriefReady artifacts
(ProjectBrief, DeliverablesChecklist, ClarificationQuestionResult)
plus the latest 7-module analysis into the 13-section Brief Studio editor model.

Rules:
- ZERO Gemini API calls.
- Never invents client decisions, technologies, budgets, timelines, or NFRs.
- Clearly labels missing items as requiring client confirmation.
- Keeps assumptions, risks, and open decisions distinct from confirmed requirements.
- Proposed acceptance criteria are strictly traceable to confirmed requirements
  and explicitly marked as subject to stakeholder approval.
"""

from __future__ import annotations

from typing import Any

NOT_SPECIFIED = "Not specified in the original project request — requires client confirmation."


def _as_dict(value: Any) -> dict[str, Any]:
    if value is None:
        return {}
    if hasattr(value, "model_dump"):
        return value.model_dump(mode="json")
    return value if isinstance(value, dict) else {}


def _clean_text(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _dedupe(items: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for raw in items:
        item = raw.strip()
        if not item:
            continue
        key = item.lower()
        if key not in seen:
            seen.add(key)
            out.append(item)
    return out


def _derive_acceptance_criterion(requirement: str, evidence: str = "") -> str:
    """Translate a single confirmed requirement into a testable proposed criterion."""
    req = requirement.strip().rstrip(".")
    low = req.lower()

    if "regist" in low and ("log in" in low or "login" in low):
        criterion = (
            "Customers must be able to register a new account and log in with valid "
            "credentials, while invalid credentials are rejected."
        )
    elif "brows" in low and "cart" in low:
        criterion = (
            "Customers must be able to browse available products and add selected "
            "items to a shopping cart."
        )
    elif "brows" in low:
        criterion = "Customers must be able to browse available products."
    elif "cart" in low:
        criterion = "Customers must be able to add items to and use a shopping cart."
    elif "online payment" in low or ("payment" in low and "online" in low):
        criterion = (
            "Customers must be able to complete online payments through the "
            "client-approved payment gateway (gateway selection pending confirmation)."
        )
    elif "admin" in low and ("product" in low or "order" in low or "management" in low):
        criterion = (
            "Administrators must be able to access the admin dashboard to manage "
            "products and orders."
        )
    else:
        criterion = (
            f"The delivered system must satisfy '{req}' and allow stakeholder "
            "verification against the agreed behavior."
        )

    trace = f" [Source: {req}"
    if evidence:
        trace += f' — "{evidence.strip()}"'
    trace += "]"
    return f"• {criterion}{trace}"


def map_to_studio_brief(
    *,
    project_brief: Any = None,
    deliverables: Any = None,
    clarifications: Any = None,
    analysis_results: dict[str, Any] | None = None,
    raw_request: str = "",
) -> dict[str, str]:
    """Return a dict containing all 13 Brief Studio sections."""
    brief = _as_dict(project_brief)
    deliv = _as_dict(deliverables)
    clar = _as_dict(clarifications)
    analysis = analysis_results if isinstance(analysis_results, dict) else {}

    classification = _as_dict(analysis.get("classification"))
    overview_obj = _as_dict(
        classification.get("project_overview") or analysis.get("project_overview")
    )
    details = _as_dict(
        classification.get("extracted_details") or analysis.get("extracted_details")
    )
    req_cls = _as_dict(
        classification.get("requirement_classification")
        or analysis.get("requirement_classification")
    )
    missing_decisions_obj = _as_dict(analysis.get("missing_decisions"))
    scope_risks_obj = _as_dict(analysis.get("scope_risks"))
    contra_deps_obj = _as_dict(analysis.get("contradictions_dependencies"))
    scope_bounds_obj = _as_dict(analysis.get("scope_boundaries"))

    # 01 — Project Overview
    overview = (
        _clean_text(brief.get("project_overview"))
        or _clean_text(overview_obj.get("project_description"))
        or NOT_SPECIFIED
    )

    # 02 — Problem Statement (strictly grounded in provided request; no invented pain points)
    cleaned_request = _clean_text(raw_request)
    if cleaned_request:
        problem_statement = (
            f'Client request context: "{cleaned_request}"\n\n'
            "Note: No explicit business problem statement, current pain point, or "
            "measurable baseline was provided — requires client confirmation."
        )
    elif overview != NOT_SPECIFIED:
        problem_statement = (
            f"Supported scope context: {overview}\n\n"
            "Note: No explicit business problem statement was provided — requires client confirmation."
        )
    else:
        problem_statement = NOT_SPECIFIED

    # 03 — Project Objectives
    objectives = (
        _clean_text(brief.get("main_objective"))
        or _clean_text(overview_obj.get("main_objective"))
        or NOT_SPECIFIED
    )

    # 04 — Functional Requirements (confirmed only; unclear kept separate)
    confirmed_items: list[dict[str, str]] = []
    source_confirmed = brief.get("confirmed_requirements") or req_cls.get("confirmed") or []
    for item in source_confirmed:
        if isinstance(item, dict):
            req_txt = _clean_text(item.get("requirement"))
            ev_txt = _clean_text(item.get("evidence"))
            if req_txt:
                confirmed_items.append({"requirement": req_txt, "evidence": ev_txt})
        elif isinstance(item, str) and item.strip():
            confirmed_items.append({"requirement": item.strip(), "evidence": ""})

    if not confirmed_items and isinstance(details.get("features"), list):
        for feat in details["features"]:
            if _clean_text(feat):
                confirmed_items.append({"requirement": _clean_text(feat), "evidence": _clean_text(feat)})

    func_lines: list[str] = []
    if confirmed_items:
        func_lines.append("Confirmed Requirements:")
        for item in confirmed_items:
            ev_suffix = f' (Evidence: "{item["evidence"]}")' if item["evidence"] else ""
            func_lines.append(f'• {item["requirement"]}{ev_suffix}')

    unclear_items = req_cls.get("unclear") or []
    unclear_lines: list[str] = []
    for item in unclear_items:
        if isinstance(item, dict) and _clean_text(item.get("requirement")):
            reason = _clean_text(item.get("reason"))
            unclear_lines.append(
                f'• {item["requirement"].strip()}' + (f" — {reason}" if reason else "")
            )
    if unclear_lines:
        if func_lines:
            func_lines.append("")
        func_lines.append("Unclear Requirements (Require Clarification):")
        func_lines.extend(unclear_lines)

    functional_requirements = "\n".join(func_lines) if func_lines else NOT_SPECIFIED

    # 05 — Non-Functional Requirements (never invent NFRs; surface risks strictly as prompts)
    nfr_lines: list[str] = [
        "No explicit non-functional requirements (performance, security, availability, "
        "compliance, or accessibility targets) were specified in the client request — "
        "requires client confirmation."
    ]
    risks = scope_risks_obj.get("risks") or []
    risk_prompts: list[str] = []
    for r in risks:
        if isinstance(r, dict) and _clean_text(r.get("risk")):
            sev = _clean_text(r.get("severity")) or "Medium"
            rec = _clean_text(r.get("recommended_action"))
            risk_prompts.append(
                f'• [{sev}] {r["risk"].strip()}' + (f" — {rec}" if rec else "")
            )
    if risk_prompts:
        nfr_lines.append("")
        nfr_lines.append("Flagged quality/security items requiring client confirmation (NOT confirmed requirements):")
        nfr_lines.extend(risk_prompts)
    non_functional_requirements = "\n".join(nfr_lines)

    # 06 — Proposed Technology Stack
    techs = _dedupe(
        [_clean_text(t) for t in (brief.get("technologies") or details.get("technologies") or [])]
    )
    tech_lines: list[str] = []
    if techs:
        tech_lines.extend(f"• {t}" for t in techs)
    else:
        tech_lines.append("Not specified — requires client confirmation. No technologies or frameworks have been selected yet.")

    tech_decisions = [
        _clean_text(d)
        for d in (brief.get("open_decisions") or [])
        if any(kw in _clean_text(d).lower() for kw in ("tech", "stack", "host", "infra", "cloud", "payment"))
    ]
    if tech_decisions:
        tech_lines.append("")
        tech_lines.append("Open Technical Decisions:")
        tech_lines.extend(f"• {d} — requires client confirmation" for d in _dedupe(tech_decisions))
    tech_stack = "\n".join(tech_lines)

    # 07 — Project Scope
    in_scope_raw = brief.get("in_scope") or scope_bounds_obj.get("in_scope") or []
    scope_lines: list[str] = []
    in_scope_entries: list[str] = []
    for item in in_scope_raw:
        if isinstance(item, dict):
            label = _clean_text(item.get("requirement") or item.get("item"))
            if label:
                in_scope_entries.append(f"• {label}")
        elif isinstance(item, str) and item.strip():
            in_scope_entries.append(f"• {item.strip()}")
    if in_scope_entries:
        scope_lines.append("In Scope:")
        scope_lines.extend(_dedupe(in_scope_entries))

    not_defined_raw = scope_bounds_obj.get("not_yet_defined") or []
    not_defined_entries: list[str] = []
    for item in not_defined_raw:
        if isinstance(item, dict):
            label = _clean_text(item.get("item") or item.get("requirement"))
            reason = _clean_text(item.get("reason"))
            if label:
                not_defined_entries.append(f"• {label}" + (f" — {reason}" if reason else ""))
    if not_defined_entries:
        if scope_lines:
            scope_lines.append("")
        scope_lines.append("Not Yet Defined (Requires Clarification):")
        scope_lines.extend(not_defined_entries)

    scope = "\n".join(scope_lines) if scope_lines else NOT_SPECIFIED

    # 08 — Out-of-Scope Items
    out_raw = brief.get("out_of_scope") or scope_bounds_obj.get("out_of_scope") or []
    out_entries: list[str] = []
    for item in out_raw:
        if isinstance(item, dict):
            label = _clean_text(item.get("requirement") or item.get("item"))
            if label:
                out_entries.append(f"• {label}")
        elif isinstance(item, str) and item.strip():
            out_entries.append(f"• {item.strip()}")
    out_of_scope = (
        "\n".join(_dedupe(out_entries))
        if out_entries
        else "Not specified — no explicit out-of-scope exclusions were stated in the client request. Requires client confirmation to prevent scope creep."
    )

    # 09 — Deliverables
    deliv_raw = deliv.get("deliverables") or []
    deliv_lines: list[str] = []
    for idx, item in enumerate(deliv_raw, start=1):
        if isinstance(item, dict) and _clean_text(item.get("title")):
            title = _clean_text(item.get("title"))
            desc = _clean_text(item.get("description"))
            rel = _clean_text(item.get("related_requirement"))
            block = f"{idx}. {title}"
            if desc:
                block += f"\n   {desc}"
            if rel:
                block += f"\n   Related requirement: {rel}"
            deliv_lines.append(block)
    if not deliv_lines and isinstance(details.get("pages"), list):
        for p in details["pages"]:
            if _clean_text(p):
                deliv_lines.append(f"• {_clean_text(p)}")
    deliverables_text = (
        "\n\n".join(deliv_lines)
        if deliv_lines
        else "Not specified — generate Deliverables or confirm deliverables with the client."
    )

    # 10 — Assumptions (explicitly state none confirmed; list open decisions separately)
    assump_lines: list[str] = [
        "No explicit assumptions were provided in the original client request. "
        "Do NOT treat unconfirmed items below as agreed requirements."
    ]
    open_decisions = _dedupe(
        [_clean_text(d) for d in (brief.get("open_decisions") or [])]
        + [
            _clean_text(d.get("decision"))
            for d in (missing_decisions_obj.get("missing_decisions") or [])
            if isinstance(d, dict)
        ]
    )
    if open_decisions:
        assump_lines.append("")
        assump_lines.append("Open decisions requiring client confirmation:")
        assump_lines.extend(f"• {d}" for d in open_decisions)
    elif clar.get("questions"):
        assump_lines.append("")
        assump_lines.append("Pending clarification topics:")
        for q in (clar.get("questions") or [])[:6]:
            if isinstance(q, dict) and _clean_text(q.get("related_issue")):
                assump_lines.append(f'• {_clean_text(q.get("related_issue"))}')
    assumptions = "\n".join(assump_lines)

    # 11 — Constraints (timeline, budget, known constraints, responsibilities)
    timeline = _clean_text(brief.get("timeline") or details.get("timeline"))
    budget = _clean_text(brief.get("budget") or details.get("budget"))
    constraint_lines = [
        f"Timeline: {timeline if timeline else 'Not specified — requires client confirmation'}",
        f"Budget: {budget if budget else 'Not specified — requires client confirmation'}",
    ]
    responsibilities = _dedupe(
        [_clean_text(r) for r in (brief.get("responsibilities") or details.get("responsibilities") or [])]
    )
    if responsibilities:
        constraint_lines.append("")
        constraint_lines.append("Client / Team Responsibilities:")
        constraint_lines.extend(f"• {r}" for r in responsibilities)
    missing_constraints = [
        _clean_text(m.get("requirement"))
        for m in (req_cls.get("missing") or [])
        if isinstance(m, dict)
        and _clean_text(m.get("requirement"))
        and _clean_text(m.get("requirement")).lower() not in ("project budget", "project timeline")
    ]
    if missing_constraints:
        constraint_lines.append("")
        constraint_lines.append("Additional Missing Information:")
        constraint_lines.extend(f"• {m} — requires client confirmation" for m in _dedupe(missing_constraints))
    constraints = "\n".join(constraint_lines)

    # 12 — Dependencies
    dep_lines: list[str] = []
    seen_dep_names: set[str] = set()
    for dep in contra_deps_obj.get("dependencies") or []:
        if isinstance(dep, dict) and _clean_text(dep.get("dependency")):
            name = _clean_text(dep.get("dependency"))
            seen_dep_names.add(name.lower())
            impact = _clean_text(dep.get("impact"))
            rel = _clean_text(dep.get("related_requirement"))
            entry = f"• {name}"
            if rel:
                entry += f" (Related: {rel})"
            if impact:
                entry += f"\n  Impact: {impact}"
            dep_lines.append(entry)
    for raw_dep in (brief.get("dependencies") or []) + (details.get("dependencies") or []):
        name = _clean_text(raw_dep)
        if name and name.lower() not in seen_dep_names:
            seen_dep_names.add(name.lower())
            dep_lines.append(f"• {name}")
    dependencies = (
        "\n".join(dep_lines)
        if dep_lines
        else "Not specified — no external dependencies were explicitly identified. Confirm third-party integrations with the client."
    )

    # 13 — Acceptance Criteria (strictly derived from confirmed requirements, subject to approval)
    if confirmed_items:
        ac_lines = [
            "Proposed Acceptance Criteria (Derived from confirmed requirements — subject to stakeholder approval):"
        ]
        for item in confirmed_items:
            ac_lines.append(_derive_acceptance_criterion(item["requirement"], item["evidence"]))
        acceptance_criteria = "\n".join(ac_lines)
    else:
        acceptance_criteria = (
            "Not specified — confirmed requirements are needed before testable acceptance "
            "criteria can be proposed."
        )

    return {
        "overview": overview,
        "problemStatement": problem_statement,
        "objectives": objectives,
        "functionalRequirements": functional_requirements,
        "nonFunctionalRequirements": non_functional_requirements,
        "techStack": tech_stack,
        "scope": scope,
        "outOfScope": out_of_scope,
        "deliverables": deliverables_text,
        "assumptions": assumptions,
        "constraints": constraints,
        "dependencies": dependencies,
        "acceptanceCriteria": acceptance_criteria,
    }
