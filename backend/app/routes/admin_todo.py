from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from typing import Optional
from datetime import date

from app.core.database import get_db
from app.core.security import require_roles
from app.models.admin_todo import AdminTodoTask
from app.utils.response import success_response, error_response

router = APIRouter(prefix="/api/admin-todos", tags=["Admin To-Do List"])

ADMIN_ROLES = ["admin_user", "admin_admin", "super_admin"]


class AdminTodoPayload(BaseModel):
    due_date: date
    task: str = Field(..., min_length=1, max_length=500)
    owner: str = Field(..., min_length=1, max_length=255)
    status: str = Field(default="Pending", pattern="^(Pending|In Process|Completed)$")
    comments: Optional[str] = None


def serialize_todo(t: AdminTodoTask) -> dict:
    return {
        "id": t.id,
        "due_date": str(t.due_date),
        "task": t.task,
        "owner": t.owner,
        "status": t.status,
        "comments": t.comments or "",
    }


@router.get("")
def list_todos(
    year: Optional[int] = Query(None, ge=2000, le=2100),
    month: Optional[int] = Query(None, ge=1, le=12),
    status: Optional[str] = Query(None),
    owner: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(AdminTodoTask)

    if year and month:
        start_date = date(year, month, 1)
        end_date = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)
        query = query.filter(AdminTodoTask.due_date >= start_date, AdminTodoTask.due_date < end_date)
    if status and status != "ALL":
        query = query.filter(AdminTodoTask.status == status)
    if owner and owner != "ALL":
        query = query.filter(AdminTodoTask.owner == owner)

    tasks = query.order_by(AdminTodoTask.due_date.asc(), AdminTodoTask.id.desc()).all()
    return JSONResponse(status_code=200, content=success_response("Tasks fetched", [serialize_todo(t) for t in tasks]))


@router.post("", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def create_todo(payload: AdminTodoPayload, db: Session = Depends(get_db)):
    t = AdminTodoTask(
        due_date=payload.due_date,
        task=payload.task.strip(),
        owner=payload.owner.strip(),
        status=payload.status,
        comments=payload.comments,
    )
    db.add(t)
    db.commit()
    db.refresh(t)
    return JSONResponse(status_code=201, content=success_response("Task created", serialize_todo(t)))


@router.put("/{task_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def update_todo(task_id: int, payload: AdminTodoPayload, db: Session = Depends(get_db)):
    t = db.query(AdminTodoTask).filter(AdminTodoTask.id == task_id).first()
    if not t:
        return JSONResponse(status_code=404, content=error_response("Task not found"))

    t.due_date = payload.due_date
    t.task = payload.task.strip()
    t.owner = payload.owner.strip()
    t.status = payload.status
    t.comments = payload.comments
    db.commit()
    db.refresh(t)
    return JSONResponse(status_code=200, content=success_response("Task updated", serialize_todo(t)))


@router.delete("/{task_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def delete_todo(task_id: int, db: Session = Depends(get_db)):
    t = db.query(AdminTodoTask).filter(AdminTodoTask.id == task_id).first()
    if not t:
        return JSONResponse(status_code=404, content=error_response("Task not found"))
    db.delete(t)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("Task deleted"))
