from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel, Field
from typing import Optional
from datetime import date

from app.core.database import get_db
from app.core.security import require_roles
from app.models.inventory import InventorySIMCard, InventorySystem, InventoryKeyboard, InventoryMouse, InventoryHeadphone
from app.models.employee import Employee
from app.utils.response import success_response, error_response

router = APIRouter(prefix="/api/inventory", tags=["Admin Inventory"])

ADMIN_ROLES = ["admin_user", "admin_admin", "super_admin"]


# ─────────────────────────────────────────────────────────────
# PAYLOADS
# ─────────────────────────────────────────────────────────────

class SIMCardPayload(BaseModel):
    sim_number: str = Field(..., min_length=1, max_length=50)
    operator: str = Field(..., min_length=1, max_length=50)  # Airtel | Jio | Other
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


class KeyboardUpdatePayload(BaseModel):
    current_user_id: Optional[str] = None
    current_user_name: Optional[str] = None


# ─────────────────────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────────────────────

def _employee_by_code(db: Session, employee_id: str) -> Optional[Employee]:
    code = employee_id.strip()
    return db.query(Employee).filter(
        (Employee.employee_id == code) | (Employee.id == int(code) if code.isdigit() else False)
    ).first()


def _shift_sim_previous(sim: InventorySIMCard, leaving_name: Optional[str]):
    if leaving_name:
        sim.previous_user_3 = sim.previous_user_2
        sim.previous_user_2 = sim.previous_user_1
        sim.previous_user_1 = leaving_name


def serialize_sim(s: InventorySIMCard) -> dict:
    return {
        "id": s.id,
        "sim_number": s.sim_number,
        "operator": s.operator,
        "current_user_id": s.current_user_id,
        "current_user": s.current_user_name if s.current_user_name else "In Store",
        "bu": s.bu or "",
        "previous_user_1": s.previous_user_1 or "",
        "previous_user_2": s.previous_user_2 or "",
        "previous_user_3": s.previous_user_3 or "",
        "monthly_charges": s.monthly_charges,
    }


def serialize_asset(a, with_type: bool = False) -> dict:
    data = {
        "id": a.id,
        "rm_code": a.rm_code,
        "current_user_id": getattr(a, "current_user_id", None),
        "current_user": a.current_user_name if getattr(a, "current_user_name", None) else "In Store",
        "previous_user": getattr(a, "previous_user_name", None) or "",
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
    }


# ─────────────────────────────────────────────────────────────
# 4.4 SIM CARDS
# ─────────────────────────────────────────────────────────────

@router.get("/sim-cards")
def list_sim_cards(
    bu: Optional[str] = Query(None),
    operator: Optional[str] = Query(None),
    in_store: Optional[bool] = Query(None, description="true = only unassigned cards"),
    db: Session = Depends(get_db),
):
    query = db.query(InventorySIMCard)
    if bu and bu != "ALL":
        query = query.filter(InventorySIMCard.bu == bu)
    if operator and operator != "ALL":
        query = query.filter(InventorySIMCard.operator == operator)
    if in_store:
        query = query.filter(InventorySIMCard.current_user_id.is_(None))
    rows = query.order_by(InventorySIMCard.id.desc()).all()  # newest first
    return JSONResponse(status_code=200, content=success_response("SIM cards fetched", [serialize_sim(r) for r in rows]))


@router.post("/sim-cards", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def add_sim_card(payload: SIMCardPayload, db: Session = Depends(get_db)):
    number = payload.sim_number.strip()
    if db.query(InventorySIMCard).filter(InventorySIMCard.sim_number == number).first():
        return JSONResponse(status_code=400, content=error_response("This SIM number already exists in the inventory"))
    sim = InventorySIMCard(sim_number=number, operator=payload.operator.strip(), monthly_charges=payload.monthly_charges)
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
    sim.monthly_charges = payload.monthly_charges  # manual entry
    db.commit()
    db.refresh(sim)
    return JSONResponse(status_code=200, content=success_response("SIM card updated", serialize_sim(sim)))


@router.delete("/sim-cards/{sim_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def delete_sim_card(sim_id: int, db: Session = Depends(get_db)):
    sim = db.query(InventorySIMCard).filter(InventorySIMCard.id == sim_id).first()
    if not sim:
        return JSONResponse(status_code=404, content=error_response("SIM card not found"))
    db.delete(sim)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("SIM card deleted"))


@router.post("/sim-cards/{sim_id}/assign", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def assign_sim_card(sim_id: int, payload: SIMAssignPayload, db: Session = Depends(get_db)):
    sim = db.query(InventorySIMCard).filter(InventorySIMCard.id == sim_id).first()
    if not sim:
        return JSONResponse(status_code=404, content=error_response("SIM card not found"))
    emp = _employee_by_code(db, payload.employee_id)
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))
    if sim.current_user_id == emp.employee_id:
        return JSONResponse(status_code=400, content=error_response("SIM card is already assigned to this employee"))
    _shift_sim_previous(sim, sim.current_user_name)
    sim.current_user_id = emp.employee_id
    sim.current_user_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip()
    sim.bu = emp.assigned_business_unit or sim.bu
    db.commit()
    db.refresh(sim)
    return JSONResponse(status_code=200, content=success_response("SIM card assigned", serialize_sim(sim)))


@router.post("/sim-cards/{sim_id}/return", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def return_sim_card(sim_id: int, db: Session = Depends(get_db)):
    sim = db.query(InventorySIMCard).filter(InventorySIMCard.id == sim_id).first()
    if not sim:
        return JSONResponse(status_code=404, content=error_response("SIM card not found"))
    _shift_sim_previous(sim, sim.current_user_name)
    sim.current_user_id = None
    sim.current_user_name = None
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
    in_store: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(InventorySystem)
    if system_type and system_type != "ALL":
        query = query.filter(InventorySystem.system_type == system_type)
    if brand and brand != "ALL":
        query = query.filter(InventorySystem.brand == brand)
    if in_store:
        query = query.filter(InventorySystem.current_user_id.is_(None))
    rows = query.order_by(InventorySystem.id.desc()).all()
    return JSONResponse(status_code=200, content=success_response("Systems fetched", [serialize_asset(r, with_type=True) for r in rows]))


@router.post("/systems", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def add_system(payload: SystemPayload, db: Session = Depends(get_db)):
    code = payload.rm_code.strip()
    if db.query(InventorySystem).filter(InventorySystem.rm_code == code).first():
        return JSONResponse(status_code=400, content=error_response("This system RM Code already exists in the inventory"))
    row = InventorySystem(rm_code=code, system_type=payload.system_type, brand=(payload.brand or "").strip() or None)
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


@router.delete("/systems/{system_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def delete_system(system_id: int, db: Session = Depends(get_db)):
    row = db.query(InventorySystem).filter(InventorySystem.id == system_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("System not found"))
    db.delete(row)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("System deleted"))


@router.post("/systems/{system_id}/assign", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def assign_system(system_id: int, payload: SIMAssignPayload, db: Session = Depends(get_db)):
    row = db.query(InventorySystem).filter(InventorySystem.id == system_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("System not found"))
    emp = _employee_by_code(db, payload.employee_id)
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))
    if row.current_user_name:
        row.previous_user_name = row.current_user_name
    row.current_user_id = emp.employee_id
    row.current_user_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip()
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("System assigned", serialize_asset(row, with_type=True)))


@router.post("/systems/{system_id}/return", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def return_system(system_id: int, db: Session = Depends(get_db)):
    row = db.query(InventorySystem).filter(InventorySystem.id == system_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("System not found"))
    if row.current_user_name:
        row.previous_user_name = row.current_user_name
    row.current_user_id = None
    row.current_user_name = None
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("System returned to store", serialize_asset(row, with_type=True)))


# ─────────────────────────────────────────────────────────────
# 4.6 KEYBOARDS  |  4.7 MICE  (identical shape)
# ─────────────────────────────────────────────────────────────

@router.get("/keyboards")
def list_keyboards(in_store: Optional[bool] = Query(None), db: Session = Depends(get_db)):
    query = db.query(InventoryKeyboard)
    if in_store:
        query = query.filter(InventoryKeyboard.current_user_id.is_(None))
    rows = query.order_by(InventoryKeyboard.id.desc()).all()
    return JSONResponse(status_code=200, content=success_response("Keyboards fetched", [serialize_asset(r) for r in rows]))


@router.post("/keyboards", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def add_keyboard(payload: SimpleCodePayload, db: Session = Depends(get_db)):
    code = payload.rm_code.strip()
    if db.query(InventoryKeyboard).filter(InventoryKeyboard.rm_code == code).first():
        return JSONResponse(status_code=400, content=error_response("This keyboard RM Code already exists in the inventory"))
    row = InventoryKeyboard(rm_code=code)
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return JSONResponse(status_code=400, content=error_response("This keyboard RM Code already exists in the inventory"))
    db.refresh(row)
    return JSONResponse(status_code=201, content=success_response("Keyboard added", serialize_asset(row)))


@router.delete("/keyboards/{item_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def delete_keyboard(item_id: int, db: Session = Depends(get_db)):
    row = db.query(InventoryKeyboard).filter(InventoryKeyboard.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Keyboard not found"))
    db.delete(row)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("Keyboard deleted"))


@router.post("/keyboards/{item_id}/assign", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def assign_keyboard(item_id: int, payload: SIMAssignPayload, db: Session = Depends(get_db)):
    row = db.query(InventoryKeyboard).filter(InventoryKeyboard.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Keyboard not found"))
    emp = _employee_by_code(db, payload.employee_id)
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))
    if row.current_user_name:
        row.previous_user_name = row.current_user_name
    row.current_user_id = emp.employee_id
    row.current_user_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip()
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("Keyboard assigned", serialize_asset(row)))


@router.post("/keyboards/{item_id}/return", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def return_keyboard(item_id: int, db: Session = Depends(get_db)):
    row = db.query(InventoryKeyboard).filter(InventoryKeyboard.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Keyboard not found"))
    if row.current_user_name:
        row.previous_user_name = row.current_user_name
    row.current_user_id = None
    row.current_user_name = None
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("Keyboard returned to store", serialize_asset(row)))


@router.get("/mice")
def list_mice(in_store: Optional[bool] = Query(None), db: Session = Depends(get_db)):
    query = db.query(InventoryMouse)
    if in_store:
        query = query.filter(InventoryMouse.current_user_id.is_(None))
    rows = query.order_by(InventoryMouse.id.desc()).all()
    return JSONResponse(status_code=200, content=success_response("Mice fetched", [serialize_asset(r) for r in rows]))


@router.post("/mice", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def add_mouse(payload: SimpleCodePayload, db: Session = Depends(get_db)):
    code = payload.rm_code.strip()
    if db.query(InventoryMouse).filter(InventoryMouse.rm_code == code).first():
        return JSONResponse(status_code=400, content=error_response("This mouse RM Code already exists in the inventory"))
    row = InventoryMouse(rm_code=code)
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return JSONResponse(status_code=400, content=error_response("This mouse RM Code already exists in the inventory"))
    db.refresh(row)
    return JSONResponse(status_code=201, content=success_response("Mouse added", serialize_asset(row)))


@router.delete("/mice/{item_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def delete_mouse(item_id: int, db: Session = Depends(get_db)):
    row = db.query(InventoryMouse).filter(InventoryMouse.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Mouse not found"))
    db.delete(row)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("Mouse deleted"))


@router.post("/mice/{item_id}/assign", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def assign_mouse(item_id: int, payload: SIMAssignPayload, db: Session = Depends(get_db)):
    row = db.query(InventoryMouse).filter(InventoryMouse.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Mouse not found"))
    emp = _employee_by_code(db, payload.employee_id)
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))
    if row.current_user_name:
        row.previous_user_name = row.current_user_name
    row.current_user_id = emp.employee_id
    row.current_user_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip()
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("Mouse assigned", serialize_asset(row)))


@router.post("/mice/{item_id}/return", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def return_mouse(item_id: int, db: Session = Depends(get_db)):
    row = db.query(InventoryMouse).filter(InventoryMouse.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Mouse not found"))
    if row.current_user_name:
        row.previous_user_name = row.current_user_name
    row.current_user_id = None
    row.current_user_name = None
    db.commit()
    db.refresh(row)
    return JSONResponse(status_code=200, content=success_response("Mouse returned to store", serialize_asset(row)))


# ─────────────────────────────────────────────────────────────
# 4.8 HEADPHONES
# ─────────────────────────────────────────────────────────────

@router.get("/headphones")
def list_headphones(location: Optional[str] = Query(None), db: Session = Depends(get_db)):
    query = db.query(InventoryHeadphone)
    if location and location != "ALL":
        query = query.filter(InventoryHeadphone.location == location)
    rows = query.order_by(InventoryHeadphone.id.desc()).all()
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


@router.delete("/headphones/{item_id}", dependencies=[Depends(require_roles(ADMIN_ROLES))])
def delete_headphone(item_id: int, db: Session = Depends(get_db)):
    row = db.query(InventoryHeadphone).filter(InventoryHeadphone.id == item_id).first()
    if not row:
        return JSONResponse(status_code=404, content=error_response("Headphone not found"))
    db.delete(row)
    db.commit()
    return JSONResponse(status_code=200, content=success_response("Headphone deleted"))
