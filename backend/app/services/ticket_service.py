from sqlalchemy.orm import Session
from sqlalchemy import or_
from datetime import date
from app.models.ticket import Ticket
from app.models.employee import Employee
from app.schemas.ticket import TicketCreate
from app.services.notification_service import notify_user

VALID_TICKET_STATUSES = {"OPEN", "IN_PROGRESS", "COMPLETED"}


def get_employee_name(db: Session, emp_id: str) -> str:
    emp = db.query(Employee).filter(Employee.employee_id == emp_id).first()
    if emp:
        return f"{emp.first_name or ''} {emp.last_name or ''}".strip()
    return emp_id


def list_assignable_admins(db: Session, emp_id: str = None):
    roles = ["hr", "admin_user", "admin_admin", "super_admin", "account_user"]
    employees = db.query(Employee).filter(
        Employee.system_role.in_(roles),
        Employee.status == "Active" # Assuming active employees only
    ).all()
    
    manager = None
    # Add reporting manager if emp_id is provided
    if emp_id:
        current_emp = db.query(Employee).filter(Employee.employee_id == emp_id).first()
        if current_emp and current_emp.reporting_to:
            manager_ref = str(current_emp.reporting_to).strip().lower()
            for e in db.query(Employee).all():
                full_name = f"{e.first_name or ''} {e.last_name or ''}".strip().lower()
                if (
                    str(e.id) == manager_ref
                    or (e.employee_id and e.employee_id.strip().lower() == manager_ref)
                    or full_name == manager_ref
                ):
                    manager = e
                    break
            
            if manager and manager not in employees:
                employees.append(manager)
    
    result = []
    for emp in employees:
        result.append({
            "employee_id": emp.employee_id,
            "name": f"{emp.first_name} {emp.last_name}".strip(),
            "role": emp.system_role,
            "is_active": (emp.status == "Active"),
            "is_manager": (manager is not None and emp.id == manager.id)
        })
    return result


def create_ticket(db: Session, payload: TicketCreate, raised_by_emp_id: str):
    new_ticket = Ticket(
        description=payload.description,
        assigned_to=payload.assigned_to,
        raised_by=raised_by_emp_id,
        status="OPEN"
    )
    db.add(new_ticket)
    db.commit()
    db.refresh(new_ticket)

    # Bell notification for the Admin/assignee a ticket is raised to
    assignee_name = get_employee_name(db, payload.assigned_to)
    short_desc = (payload.description[:80] + "...") if payload.description and len(payload.description) > 80 else payload.description
    notify_user(db, assignee_name, f"New ticket raised: {short_desc}", link="/admin-central/tickets")
    db.commit()

    return new_ticket


def list_tickets(db: Session, role: str, emp_id: str, scope: str = "mine"):
    if scope == "all" and role in ["admin_user", "admin_admin", "super_admin", "hr"]:
        # Admin Central "Tickets Raised" view — every ticket
        return db.query(Ticket).order_by(Ticket.raised_on.desc(), Ticket.id.desc()).all()

    if role in ["user", "leader"]:
        # Requesters see tickets they raised
        tickets = db.query(Ticket).filter(Ticket.raised_by == emp_id).all()
    else:
        # Resolvers (hr, admin, etc.) see tickets assigned to them
        tickets = db.query(Ticket).filter(Ticket.assigned_to == emp_id).all()
    
    return tickets


def update_ticket_status(db: Session, ticket_id: int, new_status: str, comment: str | None, updated_by_emp_id: str):
    """
    Admin status workflow (4.9): OPEN -> IN_PROGRESS -> COMPLETED, with optional comments.
    Completing a ticket notifies the raiser (bell shows solved tickets).
    """
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        return None

    status = (new_status or "").strip().upper()
    if status not in VALID_TICKET_STATUSES:
        raise ValueError("Invalid status. Allowed: OPEN, IN_PROGRESS, COMPLETED")

    ticket.status = status
    if comment and comment.strip():
        stamp = date.today().strftime("%Y-%m-%d")
        entry = f"[{stamp}] {comment.strip()}"
        ticket.comments = f"{ticket.comments}\n{entry}" if ticket.comments else entry

    if status == "COMPLETED":
        ticket.resolved_by = updated_by_emp_id
        ticket.resolved_on = date.today()
        raiser_name = get_employee_name(db, ticket.raised_by)
        short_desc = (ticket.description[:80] + "...") if ticket.description and len(ticket.description) > 80 else ticket.description
        notify_user(db, raiser_name, f"Your ticket has been solved: {short_desc}", link="/attendance/portal/tickets")

    db.commit()
    db.refresh(ticket)
    return ticket


def resolve_ticket(db: Session, ticket_id: int, resolved_by_emp_id: str):
    """Legacy resolve endpoint — now marks the ticket COMPLETED and notifies the raiser."""
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        return None
    
    ticket.status = "COMPLETED"
    ticket.resolved_by = resolved_by_emp_id
    ticket.resolved_on = date.today()

    raiser_name = get_employee_name(db, ticket.raised_by)
    short_desc = (ticket.description[:80] + "...") if ticket.description and len(ticket.description) > 80 else ticket.description
    notify_user(db, raiser_name, f"Your ticket has been solved: {short_desc}", link="/attendance/portal/tickets")

    db.commit()
    db.refresh(ticket)
    return ticket
