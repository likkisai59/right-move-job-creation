from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.schemas.ticket import TicketCreate, TicketUpdateStatus, TicketResponse, TicketAssignee
from app.services import ticket_service

router = APIRouter(prefix="/api/tickets", tags=["tickets"])

@router.get("/assignees", response_model=List[TicketAssignee])
def get_assignees(emp_id: str = Query(None), db: Session = Depends(get_db)):
    return ticket_service.list_assignable_admins(db, emp_id)

@router.post("/", response_model=TicketResponse)
def create_ticket(
    payload: TicketCreate,
    emp_id: str = Query(...),
    db: Session = Depends(get_db)
):
    return ticket_service.create_ticket(db, payload, emp_id)

@router.get("/", response_model=List[TicketResponse])
def get_tickets(
    role: str = Query(...),
    emp_id: str = Query(...),
    scope: str = Query("mine", pattern="^(mine|all)$"),
    db: Session = Depends(get_db)
):
    return ticket_service.list_tickets(db, role, emp_id, scope)

@router.put("/{ticket_id}/status", response_model=TicketResponse)
def update_ticket_status(
    ticket_id: int,
    payload: TicketUpdateStatus,
    emp_id: str = Query(..., description="Employee ID of the Admin updating the status"),
    db: Session = Depends(get_db)
):
    from fastapi import HTTPException
    try:
        ticket = ticket_service.update_ticket_status(db, ticket_id, payload.status, payload.comment, emp_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return ticket

@router.put("/{ticket_id}/resolve", response_model=TicketResponse)
def resolve_ticket(
    ticket_id: int,
    emp_id: str = Query(...),
    db: Session = Depends(get_db)
):
    from fastapi import HTTPException
    ticket = ticket_service.resolve_ticket(db, ticket_id, emp_id)
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return ticket
