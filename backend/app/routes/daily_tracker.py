from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from typing import Optional
from datetime import date, timedelta

from app.core.database import get_db
from app.core.security import require_roles
from app.models.daily_tracker import DailyTrackerEntry
from app.models.employee import Employee
from app.utils.response import success_response, error_response

router = APIRouter(prefix="/api/daily-tracker", tags=["Admin Daily Tracker"])

ADMIN_ROLES = ["admin_user", "admin_admin", "super_admin", "hr", "leader", "user"]


class DailyTrackerPayload(BaseModel):
    entry_date: date
    employee_id: str = Field(..., min_length=1, max_length=50)
    requirements_assigned: Optional[str] = Field(None, max_length=1000)
    expectations: Optional[str] = None


def serialize_entry(e: DailyTrackerEntry) -> dict:
    return {
        "id": e.id,
        "entry_date": str(e.entry_date),
        "employee_id": e.employee_id,
        "employee_name": e.employee_name,
        "business_unit": e.business_unit or "",
        "requirements_assigned": e.requirements_assigned or "",
        "expectations": e.expectations or "",
        "created_by": e.created_by or "",
    }


def _resolve_employee(db: Session, employee_id: str) -> Optional[Employee]:
    code = employee_id.strip()
    return db.query(Employee).filter(
        (Employee.employee_id == code) | (Employee.id == int(code) if code.isdigit() else False)
    ).first()


@router.get("")
def list_entries(
    range_type: str = Query("day", pattern="^(day|week|month)$", description="TODAY | Week | Month"),
    ref_date: Optional[date] = Query(None, description="Reference date; defaults to today"),
    business_unit: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Filters: TODAY (default), Week, Month — always anchored to the reference date."""
    anchor = ref_date or date.today()
    query = db.query(DailyTrackerEntry)

    if range_type == "day":
        query = query.filter(DailyTrackerEntry.entry_date == anchor)
    elif range_type == "week":
        week_start = anchor - timedelta(days=anchor.weekday())
        week_end = week_start + timedelta(days=6)
        query = query.filter(DailyTrackerEntry.entry_date >= week_start, DailyTrackerEntry.entry_date <= week_end)
    elif range_type == "month":
        month_start = anchor.replace(day=1)
        next_month = date(anchor.year + 1, 1, 1) if anchor.month == 12 else date(anchor.year, anchor.month + 1, 1)
        query = query.filter(DailyTrackerEntry.entry_date >= month_start, DailyTrackerEntry.entry_date < next_month)

    if business_unit and business_unit != "ALL":
        query = query.filter(DailyTrackerEntry.business_unit == business_unit)

    entries = query.order_by(DailyTrackerEntry.entry_date.desc(), DailyTrackerEntry.id.desc()).all()
    return JSONResponse(status_code=200, content=success_response("Daily tracker entries fetched", [serialize_entry(e) for e in entries]))


@router.get("/employees")
def list_tracker_employees(db: Session = Depends(get_db)):
    """Active employees grouped by BU team for the tracker rows."""
    employees = db.query(Employee).filter(Employee.status == "Active").order_by(Employee.assigned_business_unit.asc(), Employee.first_name.asc()).all()
    data = [
        {
            "employee_id": e.employee_id,
            "name": f"{e.first_name or ''} {e.last_name or ''}".strip(),
            "business_unit": e.assigned_business_unit or "",
            "designation": e.designation or "",
        }
        for e in employees
    ]
    return JSONResponse(status_code=200, content=success_response("Employees fetched", data))


@router.post("", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def create_entry(payload: DailyTrackerPayload, db: Session = Depends(get_db)):
    emp = _resolve_employee(db, payload.employee_id)
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))

    # One entry per employee per day — update instead of duplicating
    existing = db.query(DailyTrackerEntry).filter(
        DailyTrackerEntry.employee_id == emp.employee_id,
        DailyTrackerEntry.entry_date == payload.entry_date,
    ).first()
    if existing:
        existing.requirements_assigned = payload.requirements_assigned
        existing.expectations = payload.expectations
        db.commit()
        db.refresh(existing)
        return JSONResponse(status_code=200, content=success_response("Entry updated for the day", serialize_entry(existing)))

    entry = DailyTrackerEntry(
        entry_date=payload.entry_date,
        employee_id=emp.employee_id,
        employee_name=f"{emp.first_name or ''} {emp.last_name or ''}".strip(),
        business_unit=emp.assigned_business_unit,
        requirements_assigned=payload.requirements_assigned,
        expectations=payload.expectations,
        created_by=None,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return JSONResponse(status_code=201, content=success_response("Entry created", serialize_entry(entry)))


@router.put("/{entry_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def update_entry(entry_id: int, payload: DailyTrackerPayload, db: Session = Depends(get_db)):
    entry = db.query(DailyTrackerEntry).filter(DailyTrackerEntry.id == entry_id).first()
    if not entry:
        return JSONResponse(status_code=404, content=error_response("Entry not found"))

    emp = _resolve_employee(db, payload.employee_id)
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))

    entry.entry_date = payload.entry_date
    entry.employee_id = emp.employee_id
    entry.employee_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip()
    entry.business_unit = emp.assigned_business_unit
    entry.requirements_assigned = payload.requirements_assigned
    entry.expectations = payload.expectations
    db.commit()
    db.refresh(entry)
    return JSONResponse(status_code=200, content=success_response("Entry updated", serialize_entry(entry)))


@router.delete("/{entry_id}", dependencies=[Depends(require_roles(["admin_user", "admin_admin", "super_admin"]))])
def delete_entry(entry_id: int, db: Session = Depends(get_db)):
    entry = db.query(DailyTrackerEntry).filter(DailyTrackerEntry.id == entry_id).first()
    if not entry:
        return JSONResponse(status_code=404, content=error_response("Entry not found"))
    db.delete(entry)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("Entry deleted"))
