from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from datetime import date, timedelta
from typing import Optional

from app.core.database import get_db
from app.models.employee import Employee
from app.models.job_candidate import JobCandidateMapping
from app.utils.response import success_response

router = APIRouter(prefix="/api/hr-metrics", tags=["HR Metrics"])


def _get_period_range(period_type: str, year: int, month: int, quarter: int):
    if period_type == "year":
        return date(year, 1, 1), date(year, 12, 31)
    if period_type == "quarter":
        start_m = (quarter - 1) * 3 + 1
        end_m = start_m + 2
        next_m = date(year + 1, 1, 1) if end_m == 12 else date(year, end_m + 1, 1)
        return date(year, start_m, 1), next_m - timedelta(days=1)
    # default: month
    next_m = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)
    return date(year, month, 1), next_m - timedelta(days=1)


@router.get("")
def get_hr_metrics(
    period_type: str = Query("month", pattern="^(month|quarter|year)$"),
    year: int = Query(2026, ge=2000, le=2100),
    month: int = Query(12, ge=1, le=12),
    quarter: int = Query(4, ge=1, le=4),
    db: Session = Depends(get_db),
):
    start_date, end_date = _get_period_range(period_type, year, month, quarter)
    employees = db.query(Employee).all()

    # ── 3.2.1 HEADCOUNT ─────────────────────────────────────────
    def is_active_on(emp: Employee, target_date: date) -> bool:
        doj = emp.date_of_joining or emp.date
        if not doj or doj > target_date:
            return False
        exit_d = emp.date_of_exit or emp.last_working_date
        if emp.status == "Inactive" and exit_d and exit_d <= target_date:
            return False
        return True

    opening_hc = sum(1 for e in employees if is_active_on(e, start_date - timedelta(days=1)))
    closing_hc = sum(1 for e in employees if is_active_on(e, end_date))
    avg_hc = round((opening_hc + closing_hc) / 2.0, 1)
    net_change = closing_hc - opening_hc
    net_change_pct = round((net_change / opening_hc) * 100, 1) if opening_hc > 0 else 0.0

    # Last 6 months trend ending at end_date's month
    trend = []
    cur_y, cur_m = end_date.year, end_date.month
    for i in range(5, -1, -1):
        m_val = cur_m - i
        y_val = cur_y
        while m_val <= 0:
            m_val += 12
            y_val -= 1
        next_m = date(y_val + 1, 1, 1) if m_val == 12 else date(y_val, m_val + 1, 1)
        m_end = next_m - timedelta(days=1)
        trend.append({
            "label": m_end.strftime("%b"),
            "count": sum(1 for e in employees if is_active_on(e, m_end)),
        })

    # ── 3.2.2 EXIT DATA ─────────────────────────────────────────
    exits = []
    for e in employees:
        exit_d = e.date_of_exit or e.last_working_date
        if e.status == "Inactive" and exit_d and start_date <= exit_d <= end_date:
            exits.append((e, exit_d))

    total_exits = len(exits)
    attrition_pct = round((total_exits / avg_hc) * 100, 1) if avg_hc > 0 else 0.0

    exit_types = {}
    early_attrition = {
        "Before 1 month": 0,
        "1-3 months": 0,
        "3-6 months": 0,
        "After 6 months": 0,
    }
    reasons = {}

    for e, exit_d in exits:
        etype = (e.exit_type or "Completed Notice Period").strip()
        exit_types[etype] = exit_types.get(etype, 0) + 1

        reason = (e.reason_for_leaving or "Other").strip()
        reasons[reason] = reasons.get(reason, 0) + 1

        doj = e.date_of_joining or e.date
        if doj:
            days = (exit_d - doj).days
            if days < 30:
                early_attrition["Before 1 month"] += 1
            elif days <= 90:
                early_attrition["1-3 months"] += 1
            elif days <= 180:
                early_attrition["3-6 months"] += 1
            else:
                early_attrition["After 6 months"] += 1

    # ── 3.2.3 ONBOARDING ────────────────────────────────────────
    new_joiners = sum(
        1 for e in employees
        if (e.date_of_joining or e.date) and start_date <= (e.date_of_joining or e.date) <= end_date
    )
    rehires = sum(
        1 for e in employees
        if (e.date_of_joining or e.date)
        and start_date <= (e.date_of_joining or e.date) <= end_date
        and (e.eligible_for_rehire or "").lower() == "yes"
    )

    mappings = db.query(JobCandidateMapping).all()
    offered_candidates = sum(
        1 for m in mappings
        if m.approval_date and start_date <= m.approval_date <= end_date
    )
    offered_drop = sum(
        1 for m in mappings
        if m.approval_date and start_date <= m.approval_date <= end_date
        and (m.status or "").lower() in ("dropped", "rejected", "declined")
    )
    next_month_start = end_date + timedelta(days=1)
    next_month_end = (
        date(next_month_start.year + 1, 1, 1) if next_month_start.month == 12
        else date(next_month_start.year, next_month_start.month + 1, 1)
    ) - timedelta(days=1)
    offered_next_month = sum(
        1 for m in mappings
        if m.joining_date and next_month_start <= m.joining_date <= next_month_end
    )
    offer_vs_joining_ratio = (
        round((new_joiners / offered_candidates) * 100, 1) if offered_candidates > 0 else 0.0
    )

    # ── 3.2.4 ONGOING EMPLOYEES ─────────────────────────────────
    tenure_buckets = {
        "Less than 6 months": 0,
        "Less than 1 year": 0,
        "1-2 years": 0,
        "2-3 years": 0,
        "3-5 years": 0,
        "5-8 years": 0,
        "8-10 years": 0,
        "10+ years": 0,
    }
    active_emps = [e for e in employees if is_active_on(e, end_date)]
    over_1_year = 0
    for e in active_emps:
        doj = e.date_of_joining or e.date
        if not doj:
            tenure_buckets["Less than 6 months"] += 1
            continue
        days = max(0, (end_date - doj).days)
        years = days / 365.25
        if years >= 1.0:
            over_1_year += 1
        if years < 0.5:
            tenure_buckets["Less than 6 months"] += 1
        elif years < 1.0:
            tenure_buckets["Less than 1 year"] += 1
        elif years < 2.0:
            tenure_buckets["1-2 years"] += 1
        elif years < 3.0:
            tenure_buckets["2-3 years"] += 1
        elif years < 5.0:
            tenure_buckets["3-5 years"] += 1
        elif years < 8.0:
            tenure_buckets["5-8 years"] += 1
        elif years < 10.0:
            tenure_buckets["8-10 years"] += 1
        else:
            tenure_buckets["10+ years"] += 1

    stability_index = round((over_1_year / len(active_emps)) * 100, 1) if active_emps else 0.0

    return JSONResponse(
        status_code=200,
        content=success_response("HR Metrics fetched", {
            "period": {"start": str(start_date), "end": str(end_date)},
            "headcount": {
                "opening": opening_hc,
                "closing": closing_hc,
                "average": avg_hc,
                "net_change": net_change,
                "net_change_pct": net_change_pct,
                "trend": trend,
            },
            "exit_data": {
                "total_exits": total_exits,
                "attrition_pct": attrition_pct,
                "exit_types": exit_types,
                "early_attrition": early_attrition,
                "reasons": reasons,
            },
            "onboarding": {
                "offered_candidates": offered_candidates,
                "offered_drop": offered_drop,
                "new_joiners": new_joiners,
                "rehires": rehires,
                "offered_next_month": offered_next_month,
                "offer_vs_joining_ratio": offer_vs_joining_ratio,
            },
            "ongoing": {
                "total_active": len(active_emps),
                "stability_index": stability_index,
                "tenure_buckets": tenure_buckets,
            },
        }),
    )
