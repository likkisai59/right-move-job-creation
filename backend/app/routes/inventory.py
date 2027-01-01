from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel, Field
from typing import Optional
from datetime import date

from app.core.database import get_db
from app.core.security import require_roles
from app.models.inventory import (
    InventorySIMCard,
    InventorySystem,
    InventoryKeyboard,
    InventoryMouse,
    InventoryHeadphone,
)
from app.models.employee import Employee
from app.utils.response import success_response, error_response

router = APIRouter(prefix="/api/inventory", tags=["Admin Inventory"])

ADMIN_ROLES = ["admin_user", "admin_admin", "super_admin"]
NON_ASSIGNABLE_STATUSES = {"Under Repair", "Discarded"}
VALID_SET_STATUSES = {"In Store", "Under Repair", "Discarded"}


# ─────────────────────────────────────────────────────────────
# PAYLOADS
# ─────────────────────────────────────────────────────────────

class SIMCardPayload(BaseModel):
    sim_number: str = Field(..., min_length=1, max_length=50)
    operator: str = Field(..., min_length=1, max_length=50)  # Airtel | Jio | VI | Other
    monthly_charges: Optional[float] = None


class SIMAssignPayload(BaseModel):
    employee_id: str = Field(..., min_length=1)


class SystemPayload(BaseModel):
    rm_code: str = Field(..., min_length=1, max_length=50)
    system_type: str = Field(..., pattern="^(PC|Laptop)$")
    brand: Optional[str] = None


class SimpleCodePayload(BaseModel):
    rm_code: str = Field(..., min_length=1, max_length=50)


class HeadphonePayload(BaseModel):
    rm_code: str = Field(..., min_length=1, max_length=50)
    brand: Optional[str] = None
    location: Optional[str] = None
    invoice_date: Optional[date] = None


class ItemStatusPayload(BaseModel):
    status: str = Field(..., min_length=1)  # In Store | Under Repair | Discarded
    remarks: Optional[str] = Field(None, max_length=255)


# ─────────────────────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────────────────────

def _employee_by_code(db: Session, employee_id: str) -> Optional[Employee]:
    code = employee_id.strip()
    if not code:
        return None
    emp = db.query(Employee).filter(Employee.employee_id == code).first()
    if not emp and code.isdigit():
        emp = db.query(Employee).filter(Employee.id == int(code)).first()
    return emp


def _employee_display_name(emp: Employee) -> str:
    full = f"{emp.first_name or ''} {emp.last_name or ''}".strip()
    return full or emp.employee_id or str(emp.id)


def _effective_status(item) -> str:
    raw = getattr(item, "status", None) or "In Store"
    if raw in NON_ASSIGNABLE_STATUSES:
        return raw
    if getattr(item, "current_user_id", None) or getattr(item, "current_user_name", None):
        return "Assigned"
    return "In Store"


def _clear_employee_asset_field(db: Session, emp_id: Optional[str], emp_field: str, code: str) -> None:
    if not emp_id or not code:
        return
    emp = _employee_by_code(db, emp_id)
    if emp and getattr(emp, emp_field, None) == code:
        setattr(emp, emp_field, None)


def _set_employee_asset_field(
    emp: Employee,
    emp_field: str,
    code: str,
    assigned_flag_field: Optional[str] = None,
) -> None:
    setattr(emp, emp_field, code)
    if assigned_flag_field:
        setattr(emp, assigned_flag_field, "Yes")


def _shift_sim_previous(sim: InventorySIMCard, leaving_name: Optional[str]):
    if leaving_name:
        sim.previous_user_3 = sim.previous_user_2
        sim.previous_user_2 = sim.previous_user_1
        sim.previous_user_1 = leaving_name


def _filter_by_status(rows: list, status_filter: Optional[str]) -> list:
    if not status_filter or status_filter == "ALL":
        return rows
    return [r for r in rows if _effective_status(r) == status_filter]


def _apply_item_status(db: Session, item, payload: ItemStatusPayload, emp_field: Optional[str], code: str, is_sim: bool = False):
    new_status = payload.status.strip()
    if new_status not in VALID_SET_STATUSES:
        return JSONResponse(
            status_code=400,
            content=error_response(f"Invalid status '{new_status}'. Allowed: In Store, Under Repair, Discarded"),
        )
    # Detach from current employee when moving to In Store / Under Repair / Discarded
    if emp_field and (getattr(item, "current_user_id", None) or getattr(item, "current_user_name", None)):
        leaving_name = getattr(item, "current_user_name", None) or getattr(item, "current_user_id", None)
        if is_sim:
            _shift_sim_previous(item, leaving_name)
        elif hasattr(item, "previous_user_name") and leaving_name:
            item.previous_user_name = leaving_name
        _clear_employee_asset_field(db, getattr(item, "current_user_id", None), emp_field, code)
        item.current_user_id = None
        item.current_user_name = None

    item.status = new_status
    item.status_remarks = (payload.remarks or "").strip() or None
    db.commit()
    db.refresh(item)
    return None


def serialize_sim(s: InventorySIMCard) -> dict:
    eff_status = _effective_status(s)
    current_user_display = s.current_user_name or s.current_user_id
    return {
        "id": s.id,
        "sim_number": s.sim_number,
        "operator": s.operator,
        "current_user_id": s.current_user_id,
        "current_user": current_user_display if current_user_display else eff_status,
        "bu": s.bu or "",
        "previous_user_1": s.previous_user_1 or "",
        "previous_user_2": s.previous_user_2 or "",
        "previous_user_3": s.previous_user_3 or "",
        "monthly_charges": s.monthly_charges,
        "status": eff_status,
        "status_remarks": s.status_remarks or "",
    }


def serialize_asset(a, with_type: bool = False) -> dict:
    eff_status = _effective_status(a)
    current_user_display = getattr(a, "current_user_name", None) or getattr(a, "current_user_id", None)
    data = {
        "id": a.id,
        "rm_code": a.rm_code,
        "current_user_id": getattr(a, "current_user_id", None),
        "current_user": current_user_display if current_user_display else eff_status,
        "previous_user": getattr(a, "previous_user_name", None) or "",
        "status": eff_status,
        "status_remarks": getattr(a, "status_remarks", None) or "",
    }
    if with_type:
        data["system_type"] = a.system_type
        data["brand"] = a.brand
    return data


def serialize_headphone(h: InventoryHeadphone) -> dict:
    return {
        "id": h.id,
        "rm_code": h.rm_code,
        "brand": h.brand or "",
        "location": h.location or "",
        "invoice_date": str(h.invoice_date) if h.invoice_date else "",
        "status": _effective_status(h),
        "status_remarks": h.status_remarks or "",
    }


# ─────────────────────────────────────────────────────────────
# 4.4 SIM CARDS
# ─────────────────────────────────────────────────────────────

@router.get("/sim-cards")
def list_sim_cards(
    bu: Optional[str] = Query(None),
    operator: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    in_store: Optional[bool] = Query(None, description="true = only unassigned & usable cards"),
    db: Session = Depends(get_db),
):
    query = db.query(InventorySIMCard)
    if bu and bu != "ALL":
        query = query.filter(InventorySIMCard.bu == bu)
    if operator and operator != "ALL":
        query = query.filter(InventorySIMCard.operator == operator)
    rows = query.order_by(InventorySIMCard.id.desc()).all()
    if in_store:
        rows = [r for r in rows if _effective_status(r) == "In Store"]
    rows = _filter_by_status(rows, status)
    return JSONResponse(status_code=200, content=success_response("SIM cards fetched", [serialize_sim(r) for r in rows]))


@router.post("/sim-cards", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def add_sim_card(payload: SIMCardPayload, db: Session = Depends(get_db)):
    number = payload.sim_number.strip()
    if db.query(InventorySIMCard).filter(InventorySIMCard.sim_number == number).first():
        return JSONResponse(status_code=400, content=error_response("This SIM number already exists in the inventory"))
    sim = InventorySIMCard(
        sim_number=number,
        operator=payload.operator.strip(),
        monthly_charges=payload.monthly_charges,
        status="In Store",
    )
    db.add(sim)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return JSONResponse(status_code=400, content=error_response("This SIM number already exists in the inventory"))
    db.refresh(sim)
    return JSONResponse(status_code=201, content=success_response("SIM card added", serialize_sim(sim)))


@router.put("/sim-cards/{sim_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def update_sim_card(sim_id: int, payload: SIMCardPayload, db: Session = Depends(get_db)):
    sim = db.query(InventorySIMCard).filter(InventorySIMCard.id == sim_id).first()
    if not sim:
        return JSONResponse(status_code=404, content=error_response("SIM card not found"))
    sim.operator = payload.operator.strip()
    sim.monthly_charges = payload.monthly_charges
    db.commit()
    db.refresh(sim)
    return JSONResponse(status_code=200, content=success_response("SIM card updated", serialize_sim(sim)))


@router.put("/sim-cards/{sim_id}/status", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def update_sim_card_status(sim_id: int, payload: ItemStatusPayload, db: Session = Depends(get_db)):
    sim = db.query(InventorySIMCard).filter(InventorySIMCard.id == sim_id).first()
    if not sim:
        return JSONResponse(status_code=404, content=error_response("SIM card not found"))
    err = _apply_item_status(db, sim, payload, emp_field="sim_card_number", code=sim.sim_number, is_sim=True)
    if err:
        return err
    return JSONResponse(status_code=200, content=success_response(f"SIM card marked as {sim.status}", serialize_sim(sim)))


@router.delete("/sim-cards/{sim_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def delete_sim_card(sim_id: int, db: Session = Depends(get_db)):
    sim = db.query(InventorySIMCard).filter(InventorySIMCard.id == sim_id).first()
    if not sim:
        return JSONResponse(status_code=404, content=error_response("SIM card not found"))
    _clear_employee_asset_field(db, sim.current_user_id, "sim_card_number", sim.sim_number)
    db.delete(sim)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("SIM card deleted"))


@router.post("/sim-cards/{sim_id}/assign", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def assign_sim_card(sim_id: int, payload: SIMAssignPayload, db: Session = Depends(get_db)):
    sim = db.query(InventorySIMCard).filter(InventorySIMCard.id == sim_id).first()
    if not sim:
        return JSONResponse(status_code=404, content=error_response("SIM card not found"))
    if sim.status in NON_ASSIGNABLE_STATUSES:
        return JSONResponse(
            status_code=400,
            content=error_response(f"Cannot assign SIM card while status is '{sim.status}'. Move it to 'In Store' first."),
        )
    emp = _employee_by_code(db, payload.employee_id)
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))
    if sim.current_user_id == emp.employee_id:
        # Ensure employee record stays synced even if re-requested
        _set_employee_asset_field(emp, "sim_card_number", sim.sim_number, "sim_card_assigned")
        sim.current_user_name = _employee_display_name(emp)
        sim.status = "Assigned"
        db.commit()
        db.refresh(sim)
        return JSONResponse(status_code=200, content=success_response("SIM card already assigned (employee synced)", serialize_sim(sim)))

    # Clear old owner's employee field if reassigned
    if sim.current_user_id and sim.current_user_id != emp.employee_id:
        _clear_employee_asset_field(db, sim.current_user_id, "sim_card_number", sim.sim_number)
    # Release any previous SIM held by the target employee
    if emp.sim_card_number and emp.sim_card_number != sim.sim_number:
        old_sim = db.query(InventorySIMCard).filter(InventorySIMCard.sim_number == emp.sim_card_number).first()
        if old_sim and old_sim.current_user_id == emp.employee_id:
            _shift_sim_previous(old_sim, old_sim.current_user_name or emp.employee_id)
            old_sim.current_user_id = None
            old_sim.current_user_name = None
            if old_sim.status not in NON_ASSIGNABLE_STATUSES:
                old_sim.status = "In Store"

    _shift_sim_previous(sim, sim.current_user_name or sim.current_user_id)
    sim.current_user_id = emp.employee_id
    sim.current_user_name = _employee_display_name(emp)
    sim.bu = emp.assigned_business_unit or sim.bu
    sim.status = "Assigned"
    sim.status_remarks = None
    _set_employee_asset_field(emp, "sim_card_number", sim.sim_number, "sim_card_assigned")
    db.commit()
    db.refresh(sim)
    return JSONResponse(status_code=200, content=success_response("SIM card assigned and synced to employee", serialize_sim(sim)))


@router.post("/sim-cards/{sim_id}/return", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def return_sim_card(sim_id: int, db: Session = Depends(get_db)):
    sim = db.query(InventorySIMCard).filter(InventorySIMCard.id == sim_id).first()
    if not sim:
        return JSONResponse(status_code=404, content=error_response("SIM card not found"))
    _shift_sim_previous(sim, sim.current_user_name or sim.current_user_id)
    _clear_employee_asset_field(db, sim.current_user_id, "sim_card_number", sim.sim_number)
    sim.current_user_id = None
    sim.current_user_name = None
    sim.status = "In Store"
    sim.status_remarks = None
    db.commit()
    db.refresh(sim)
    return JSONResponse(status_code=200, content=success_response("SIM card returned to store", serialize_sim(sim)))


# ─────────────────────────────────────────────────────────────
# 4.5 SYSTEMS
# ─────────────────────────────────────────────────────────────

@router.get("/systems")
def list_systems(
    system_type: Optional[str] = Query(None),
    brand: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    in_store: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(InventorySystem)
    if system_type and system_type != "ALL":
        query = query.filter(InventorySystem.system_type == system_type)
    if brand and brand != "ALL":
        query = query.filter(InventorySystem.brand == brand)
    rows = query.order_by(InventorySystem.id.desc()).all()
    if in_store:
        rows = [r for r in rows if _effective_status(r) == "In Store"]
    rows = _filter_by_status(rows, status)
    return JSONResponse(status_code=200, content=success_response("Systems fetched", [serialize_asset(r, with_type=True) for r in rows]))


@router.post("/systems", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def add_system(payload: SystemPayload, db: Session = Depends(get_db)):
    code = payload.rm_code.strip()
    if db.query(InventorySystem).filter(InventorySystem.rm_code == code).first():
        return JSONResponse(status_code=400, content=error_response("This system RM Code already exists in the inventory"))
    row = InventorySystem(
        rm_code=code,
        system_type=payload.system_type,
        brand=(payload.brand or "").strip() or None,
        status="In Store",
    )
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return JSONResponse(status_code=400, content=error_response("This system RM Code already exists in the inventory"))
    db.refresh(row)
    return JSONResponse(status_code=201, content=success_response("System added", serialize_asset(row, with_type=True)))


@router.put("/systems/{system_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def update_system(system_id: int, payload: SystemPayload, db: Session = Depends(get_db)):
    row = db.query(InventorySystem).filter(InventorySystem.id == system_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("System not found"))
    row.system_type = payload.system_type
    row.brand = (payload.brand or "").strip() or None
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("System updated", serialize_asset(row, with_type=True)))


@router.put("/systems/{system_id}/status", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def update_system_status(system_id: int, payload: ItemStatusPayload, db: Session = Depends(get_db)):
    row = db.query(InventorySystem).filter(InventorySystem.id == system_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("System not found"))
    err = _apply_item_status(db, row, payload, emp_field="laptop_number", code=row.rm_code)
    if err:
        return err
    return JSONResponse(status_code=200, content=success_response(f"System marked as {row.status}", serialize_asset(row, with_type=True)))


@router.delete("/systems/{system_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def delete_system(system_id: int, db: Session = Depends(get_db)):
    row = db.query(InventorySystem).filter(InventorySystem.id == system_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("System not found"))
    _clear_employee_asset_field(db, row.current_user_id, "laptop_number", row.rm_code)
    db.delete(row)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("System deleted"))


@router.post("/systems/{system_id}/assign", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def assign_system(system_id: int, payload: SIMAssignPayload, db: Session = Depends(get_db)):
    row = db.query(InventorySystem).filter(InventorySystem.id == system_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("System not found"))
    if row.status in NON_ASSIGNABLE_STATUSES:
        return JSONResponse(
            status_code=400,
            content=error_response(f"Cannot assign system while status is '{row.status}'. Move it to 'In Store' first."),
        )
    emp = _employee_by_code(db, payload.employee_id)
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))

    if row.current_user_id and row.current_user_id != emp.employee_id:
        _clear_employee_asset_field(db, row.current_user_id, "laptop_number", row.rm_code)
    if emp.laptop_number and emp.laptop_number != row.rm_code:
        old_sys = db.query(InventorySystem).filter(InventorySystem.rm_code == emp.laptop_number).first()
        if old_sys and old_sys.current_user_id == emp.employee_id:
            old_sys.previous_user_name = old_sys.current_user_name or emp.employee_id
            old_sys.current_user_id = None
            old_sys.current_user_name = None
            if old_sys.status not in NON_ASSIGNABLE_STATUSES:
                old_sys.status = "In Store"

    if row.current_user_name and row.current_user_id != emp.employee_id:
        row.previous_user_name = row.current_user_name
    row.current_user_id = emp.employee_id
    row.current_user_name = _employee_display_name(emp)
    row.status = "Assigned"
    row.status_remarks = None
    _set_employee_asset_field(emp, "laptop_number", row.rm_code, "system_assigned")
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("System assigned and synced to employee", serialize_asset(row, with_type=True)))


@router.post("/systems/{system_id}/return", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def return_system(system_id: int, db: Session = Depends(get_db)):
    row = db.query(InventorySystem).filter(InventorySystem.id == system_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("System not found"))
    if row.current_user_name or row.current_user_id:
        row.previous_user_name = row.current_user_name or row.current_user_id
    _clear_employee_asset_field(db, row.current_user_id, "laptop_number", row.rm_code)
    row.current_user_id = None
    row.current_user_name = None
    row.status = "In Store"
    row.status_remarks = None
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("System returned to store", serialize_asset(row, with_type=True)))


# ─────────────────────────────────────────────────────────────
# 4.6 KEYBOARDS
# ─────────────────────────────────────────────────────────────

@router.get("/keyboards")
def list_keyboards(
    status: Optional[str] = Query(None),
    in_store: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
):
    rows = db.query(InventoryKeyboard).order_by(InventoryKeyboard.id.desc()).all()
    if in_store:
        rows = [r for r in rows if _effective_status(r) == "In Store"]
    rows = _filter_by_status(rows, status)
    return JSONResponse(status_code=200, content=success_response("Keyboards fetched", [serialize_asset(r) for r in rows]))


@router.post("/keyboards", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def add_keyboard(payload: SimpleCodePayload, db: Session = Depends(get_db)):
    code = payload.rm_code.strip()
    if db.query(InventoryKeyboard).filter(InventoryKeyboard.rm_code == code).first():
        return JSONResponse(status_code=400, content=error_response("This keyboard RM Code already exists in the inventory"))
    row = InventoryKeyboard(rm_code=code, status="In Store")
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return JSONResponse(status_code=400, content=error_response("This keyboard RM Code already exists in the inventory"))
    db.refresh(row)
    return JSONResponse(status_code=201, content=success_response("Keyboard added", serialize_asset(row)))


@router.put("/keyboards/{item_id}/status", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def update_keyboard_status(item_id: int, payload: ItemStatusPayload, db: Session = Depends(get_db)):
    row = db.query(InventoryKeyboard).filter(InventoryKeyboard.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Keyboard not found"))
    err = _apply_item_status(db, row, payload, emp_field="keyboard_number", code=row.rm_code)
    if err:
        return err
    return JSONResponse(status_code=200, content=success_response(f"Keyboard marked as {row.status}", serialize_asset(row)))


@router.delete("/keyboards/{item_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def delete_keyboard(item_id: int, db: Session = Depends(get_db)):
    row = db.query(InventoryKeyboard).filter(InventoryKeyboard.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Keyboard not found"))
    _clear_employee_asset_field(db, row.current_user_id, "keyboard_number", row.rm_code)
    db.delete(row)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("Keyboard deleted"))


@router.post("/keyboards/{item_id}/assign", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def assign_keyboard(item_id: int, payload: SIMAssignPayload, db: Session = Depends(get_db)):
    row = db.query(InventoryKeyboard).filter(InventoryKeyboard.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Keyboard not found"))
    if row.status in NON_ASSIGNABLE_STATUSES:
        return JSONResponse(
            status_code=400,
            content=error_response(f"Cannot assign keyboard while status is '{row.status}'. Move it to 'In Store' first."),
        )
    emp = _employee_by_code(db, payload.employee_id)
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))

    if row.current_user_id and row.current_user_id != emp.employee_id:
        _clear_employee_asset_field(db, row.current_user_id, "keyboard_number", row.rm_code)
    if emp.keyboard_number and emp.keyboard_number != row.rm_code:
        old_kb = db.query(InventoryKeyboard).filter(InventoryKeyboard.rm_code == emp.keyboard_number).first()
        if old_kb and old_kb.current_user_id == emp.employee_id:
            old_kb.previous_user_name = old_kb.current_user_name or emp.employee_id
            old_kb.current_user_id = None
            old_kb.current_user_name = None
            if old_kb.status not in NON_ASSIGNABLE_STATUSES:
                old_kb.status = "In Store"

    if row.current_user_name and row.current_user_id != emp.employee_id:
        row.previous_user_name = row.current_user_name
    row.current_user_id = emp.employee_id
    row.current_user_name = _employee_display_name(emp)
    row.status = "Assigned"
    row.status_remarks = None
    _set_employee_asset_field(emp, "keyboard_number", row.rm_code)
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("Keyboard assigned and synced to employee", serialize_asset(row)))


@router.post("/keyboards/{item_id}/return", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def return_keyboard(item_id: int, db: Session = Depends(get_db)):
    row = db.query(InventoryKeyboard).filter(InventoryKeyboard.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Keyboard not found"))
    if row.current_user_name or row.current_user_id:
        row.previous_user_name = row.current_user_name or row.current_user_id
    _clear_employee_asset_field(db, row.current_user_id, "keyboard_number", row.rm_code)
    row.current_user_id = None
    row.current_user_name = None
    row.status = "In Store"
    row.status_remarks = None
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("Keyboard returned to store", serialize_asset(row)))


# ─────────────────────────────────────────────────────────────
# 4.7 MICE
# ─────────────────────────────────────────────────────────────

@router.get("/mice")
def list_mice(
    status: Optional[str] = Query(None),
    in_store: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
):
    rows = db.query(InventoryMouse).order_by(InventoryMouse.id.desc()).all()
    if in_store:
        rows = [r for r in rows if _effective_status(r) == "In Store"]
    rows = _filter_by_status(rows, status)
    return JSONResponse(status_code=200, content=success_response("Mice fetched", [serialize_asset(r) for r in rows]))


@router.post("/mice", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def add_mouse(payload: SimpleCodePayload, db: Session = Depends(get_db)):
    code = payload.rm_code.strip()
    if db.query(InventoryMouse).filter(InventoryMouse.rm_code == code).first():
        return JSONResponse(status_code=400, content=error_response("This mouse RM Code already exists in the inventory"))
    row = InventoryMouse(rm_code=code, status="In Store")
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return JSONResponse(status_code=400, content=error_response("This mouse RM Code already exists in the inventory"))
    db.refresh(row)
    return JSONResponse(status_code=201, content=success_response("Mouse added", serialize_asset(row)))


@router.put("/mice/{item_id}/status", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def update_mouse_status(item_id: int, payload: ItemStatusPayload, db: Session = Depends(get_db)):
    row = db.query(InventoryMouse).filter(InventoryMouse.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Mouse not found"))
    err = _apply_item_status(db, row, payload, emp_field="mouse_number", code=row.rm_code)
    if err:
        return err
    return JSONResponse(status_code=200, content=success_response(f"Mouse marked as {row.status}", serialize_asset(row)))


@router.delete("/mice/{item_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def delete_mouse(item_id: int, db: Session = Depends(get_db)):
    row = db.query(InventoryMouse).filter(InventoryMouse.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Mouse not found"))
    _clear_employee_asset_field(db, row.current_user_id, "mouse_number", row.rm_code)
    db.delete(row)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("Mouse deleted"))


@router.post("/mice/{item_id}/assign", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def assign_mouse(item_id: int, payload: SIMAssignPayload, db: Session = Depends(get_db)):
    row = db.query(InventoryMouse).filter(InventoryMouse.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Mouse not found"))
    if row.status in NON_ASSIGNABLE_STATUSES:
        return JSONResponse(
            status_code=400,
            content=error_response(f"Cannot assign mouse while status is '{row.status}'. Move it to 'In Store' first."),
        )
    emp = _employee_by_code(db, payload.employee_id)
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))

    if row.current_user_id and row.current_user_id != emp.employee_id:
        _clear_employee_asset_field(db, row.current_user_id, "mouse_number", row.rm_code)
    if emp.mouse_number and emp.mouse_number != row.rm_code:
        old_ms = db.query(InventoryMouse).filter(InventoryMouse.rm_code == emp.mouse_number).first()
        if old_ms and old_ms.current_user_id == emp.employee_id:
            old_ms.previous_user_name = old_ms.current_user_name or emp.employee_id
            old_ms.current_user_id = None
            old_ms.current_user_name = None
            if old_ms.status not in NON_ASSIGNABLE_STATUSES:
                old_ms.status = "In Store"

    if row.current_user_name and row.current_user_id != emp.employee_id:
        row.previous_user_name = row.current_user_name
    row.current_user_id = emp.employee_id
    row.current_user_name = _employee_display_name(emp)
    row.status = "Assigned"
    row.status_remarks = None
    _set_employee_asset_field(emp, "mouse_number", row.rm_code)
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("Mouse assigned and synced to employee", serialize_asset(row)))


@router.post("/mice/{item_id}/return", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def return_mouse(item_id: int, db: Session = Depends(get_db)):
    row = db.query(InventoryMouse).filter(InventoryMouse.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Mouse not found"))
    if row.current_user_name or row.current_user_id:
        row.previous_user_name = row.current_user_name or row.current_user_id
    _clear_employee_asset_field(db, row.current_user_id, "mouse_number", row.rm_code)
    row.current_user_id = None
    row.current_user_name = None
    row.status = "In Store"
    row.status_remarks = None
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("Mouse returned to store", serialize_asset(row)))


# ─────────────────────────────────────────────────────────────
# 4.8 HEADPHONES
# ─────────────────────────────────────────────────────────────

@router.get("/headphones")
def list_headphones(
    location: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(InventoryHeadphone)
    if location and location != "ALL":
        query = query.filter(InventoryHeadphone.location == location)
    rows = query.order_by(InventoryHeadphone.id.desc()).all()
    rows = _filter_by_status(rows, status)
    return JSONResponse(status_code=200, content=success_response("Headphones fetched", [serialize_headphone(r) for r in rows]))


@router.post("/headphones", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def add_headphone(payload: HeadphonePayload, db: Session = Depends(get_db)):
    code = payload.rm_code.strip()
    if db.query(InventoryHeadphone).filter(InventoryHeadphone.rm_code == code).first():
        return JSONResponse(status_code=400, content=error_response("This headphone RM Code already exists in the inventory"))
    row = InventoryHeadphone(
        rm_code=code,
        brand=(payload.brand or "").strip() or None,
        location=(payload.location or "").strip() or None,
        invoice_date=payload.invoice_date,
        status="In Store",
    )
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return JSONResponse(status_code=400, content=error_response("This headphone RM Code already exists in the inventory"))
    db.refresh(row)
    return JSONResponse(status_code=201, content=success_response("Headphone added", serialize_headphone(row)))


@router.put("/headphones/{item_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def update_headphone(item_id: int, payload: HeadphonePayload, db: Session = Depends(get_db)):
    row = db.query(InventoryHeadphone).filter(InventoryHeadphone.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Headphone not found"))
    row.brand = (payload.brand or "").strip() or None
    row.location = (payload.location or "").strip() or None
    row.invoice_date = payload.invoice_date
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("Headphone updated", serialize_headphone(row)))


@router.put("/headphones/{item_id}/status", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def update_headphone_status(item_id: int, payload: ItemStatusPayload, db: Session = Depends(get_db)):
    row = db.query(InventoryHeadphone).filter(InventoryHeadphone.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Headphone not found"))
    err = _apply_item_status(db, row, payload, emp_field=None, code=row.rm_code)
    if err:
        return err
    return JSONResponse(status_code=200, content=success_response(f"Headphone marked as {row.status}", serialize_headphone(row)))


@router.delete("/headphones/{item_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def delete_headphone(item_id: int, db: Session = Depends(get_db)):
    row = db.query(InventoryHeadphone).filter(InventoryHeadphone.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Headphone not found"))
    db.delete(row)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("Headphone deleted"))
