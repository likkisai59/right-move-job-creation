from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from typing import Optional
from datetime import date

from app.core.database import get_db
from app.core.security import require_roles
from app.models.employee import Employee
from app.models.hr_calendar import HRCalendarEvent
from app.utils.response import success_response, error_response

router = APIRouter(prefix="/api/hr-calendar", tags=["HR Calendar"])


class CalendarEventPayload(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    event_date: date
    event_type: str = Field(..., pattern="^(festival|event|fixed_leave|optional_leave)$")
    description: Optional[str] = None


@router.get("")
def get_hr_calendar(
    year: int = Query(..., ge=2000, le=2100),
    month: int = Query(..., ge=1, le=12),
    db: Session = Depends(get_db),
):
    """
    Returns all HR Calendar items for the given year & month:
    - Auto-populated DOB (Birthdays) from active employees
    - Auto-populated DOJ (Work Anniversaries with years completed) from active employees
    - HR-managed Festivals, Events, Fixed Leaves, Optional Leaves
    """
    items = []

    # 1. Auto-populate DOB & DOJ from Active employees
    employees = db.query(Employee).filter(Employee.status == "Active").all()
    for emp in employees:
        full_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip() or emp.employee_id

        if emp.date_of_birth and emp.date_of_birth.month == month:
            items.append({
                "id": f"dob-{emp.id}",
                "title": f"DOB - {full_name}",
                "event_date": f"{year:04d}-{month:02d}-{emp.date_of_birth.day:02d}",
                "event_type": "dob",
                "is_auto": True,
                "employee_id": emp.employee_id,
            })

        if emp.date_of_joining and emp.date_of_joining.month == month:
            years_completed = max(0, year - emp.date_of_joining.year)
            suffix = f" ({years_completed} Yr{'s' if years_completed != 1 else ''})" if years_completed > 0 else " (Joined)"
            items.append({
                "id": f"doj-{emp.id}",
                "title": f"DOJ - {full_name}{suffix}",
                "event_date": f"{year:04d}-{month:02d}-{emp.date_of_joining.day:02d}",
                "event_type": "doj",
                "is_auto": True,
                "years_completed": years_completed,
                "employee_id": emp.employee_id,
            })

    # 2. Fetch HR-managed events for this month
    start_date = date(year, month, 1)
    end_date = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)

    events = (
        db.query(HRCalendarEvent)
        .filter(HRCalendarEvent.event_date >= start_date, HRCalendarEvent.event_date < end_date)
        .order_by(HRCalendarEvent.event_date.asc())
        .all()
    )
    for ev in events:
        items.append({
            "id": ev.id,
            "title": ev.title,
            "event_date": str(ev.event_date),
            "event_type": ev.event_type,
            "description": ev.description,
            "is_auto": False,
        })

    return JSONResponse(status_code=200, content=success_response("HR Calendar fetched", items))


@router.post("/events", dependencies=[Depends(require_roles(["super_admin", "hr", "admin_admin"]))])
def create_calendar_event(payload: CalendarEventPayload, db: Session = Depends(get_db)):
    ev = HRCalendarEvent(
        title=payload.title.strip(),
        event_date=payload.event_date,
        event_type=payload.event_type,
        description=payload.description,
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return JSONResponse(
        status_code=201,
        content=success_response("Event created", {
            "id": ev.id,
            "title": ev.title,
            "event_date": str(ev.event_date),
            "event_type": ev.event_type,
            "description": ev.description,
            "is_auto": False,
        }),
    )


@router.put("/events/{event_id}", dependencies=[Depends(require_roles(["super_admin", "hr", "admin_admin"]))])
def update_calendar_event(event_id: int, payload: CalendarEventPayload, db: Session = Depends(get_db)):
    ev = db.query(HRCalendarEvent).filter(HRCalendarEvent.id == event_id).first()
    if not ev:
        return JSONResponse(status_code=404, content=error_response("Event not found"))

    ev.title = payload.title.strip()
    ev.event_date = payload.event_date
    ev.event_type = payload.event_type
    ev.description = payload.description
    db.commit()
    db.refresh(ev)
    return JSONResponse(
        status_code=200,
        content=success_response("Event updated", {
            "id": ev.id,
            "title": ev.title,
            "event_date": str(ev.event_date),
            "event_type": ev.event_type,
            "description": ev.description,
            "is_auto": False,
        }),
    )


@router.delete("/events/{event_id}", dependencies=[Depends(require_roles(["super_admin", "hr", "admin_admin"]))])
def delete_calendar_event(event_id: int, db: Session = Depends(get_db)):
    ev = db.query(HRCalendarEvent).filter(HRCalendarEvent.id == event_id).first()
    if not ev:
        return JSONResponse(status_code=404, content=error_response("Event not found"))
    db.delete(ev)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("Event deleted"))
