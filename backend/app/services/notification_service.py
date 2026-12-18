from sqlalchemy.orm import Session
from typing import List, Optional
from app.models.notification import Notification
from app.models.employee import Employee


def _full_name(emp: Employee) -> str:
    return f"{emp.first_name or ''} {emp.last_name or ''}".strip()


def notify_user(db: Session, employee_name: str, message: str, link: Optional[str] = None):
    """Creates an in-app bell notification for a single employee (by display name)."""
    if not employee_name:
        return
    db.add(Notification(employee_name=employee_name.strip(), message=message, link=link))


def notify_role(db: Session, roles: List[str], message: str, link: Optional[str] = None):
    """
    Creates a notification for every ACTIVE employee holding any of the given
    system roles (e.g. notify all Admin users, or the Accounts team).
    """
    employees = db.query(Employee).filter(
        Employee.system_role.in_([r.lower() for r in roles]),
        Employee.status == "Active"
    ).all()
    for emp in employees:
        name = _full_name(emp)
        if name:
            db.add(Notification(employee_name=name, message=message, link=link))


def notify_admins(db: Session, message: str, link: Optional[str] = None):
    notify_role(db, ["super_admin", "admin_user", "admin_admin"], message, link)


def notify_accounts_team(db: Session, message: str, link: Optional[str] = None):
    notify_role(db, ["account_user"], message, link)


def notify_hr_team(db: Session, message: str, link: Optional[str] = None):
    notify_role(db, ["hr"], message, link)
