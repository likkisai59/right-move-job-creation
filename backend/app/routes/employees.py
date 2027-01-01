from fastapi import APIRouter, Depends, Query, File, UploadFile, Header
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import Optional
from pydantic import BaseModel as PydanticBaseModel
import traceback
import os
import shutil
from datetime import datetime

from app.core.database import get_db
from app.utils.s3 import upload_to_s3
from app.utils.response import success_response, error_response
from app.schemas.employee import EmployeeCreateRequest, EmployeeUpdateRequest
from app.services import employee_service
from app.models.employee import Employee

# Define the router prefix for all endpoints in this file
router = APIRouter(prefix="/api/employees", tags=["Employees"])

# ─────────────────────────────────────────────────────────────
# SERIALIZE EMPLOYEE HELPER
# ─────────────────────────────────────────────────────────────

def serialize_employee(emp: Employee) -> dict:
    """
    Helper function to serialize an Employee model to a dict,
    ensuring all database fields are correctly serialized and sent to the frontend.
    """
    if not emp:
        return {}
    return {
        "id": emp.id,
        "employee_id": emp.employee_id,
        "first_name": emp.first_name,
        "last_name": emp.last_name,
        "blood_group": emp.blood_group,
        "gender": emp.gender,
        "country_code": emp.country_code,
        "contact_number": emp.contact_number,
        "email": emp.email,
        "permanent_address": emp.permanent_address,
        "current_address": emp.current_address,
        "designation": emp.designation,
        "date_of_joining": str(emp.date_of_joining) if emp.date_of_joining else None,
        "package": emp.package,
        "status": emp.status,
        "profile_status": emp.profile_status,
        "completion_percentage": emp.completion_percentage,
        "profile_status_hr": emp.profile_status_hr,
        "completion_percentage_hr": emp.completion_percentage_hr,
        "profile_status_admin": emp.profile_status_admin,
        "completion_percentage_admin": emp.completion_percentage_admin,
        # employee_password intentionally excluded — bcrypt hashes must never be sent to frontend
        "last_working_date": str(emp.last_working_date) if emp.last_working_date else None,
        "date": str(emp.date) if emp.date else None,
        
        # Additional fields
        "date_of_birth": str(emp.date_of_birth) if emp.date_of_birth else None,
        "countrycode_office_contact": emp.countrycode_office_contact,
        "contact_number_office": emp.contact_number_office,
        "countrycode_emergency_contact": emp.countrycode_emergency_contact,
        "emergency_contact_number": emp.emergency_contact_number,
        "aadhar_number": emp.aadhar_number,
        "aadhar_url": emp.aadhar_url,
        "pan_number": emp.pan_number,
        "pan_url": emp.pan_url,
        "marksheet_10th_url": emp.marksheet_10th_url,
        "marksheet_12th_url": emp.marksheet_12th_url,
        "marksheet_graduation_url": emp.marksheet_graduation_url,
        "present_address_proof_url": emp.present_address_proof_url,
        "permanent_address_proof_url": emp.permanent_address_proof_url,
        "photo_url": emp.photo_url,
        "medical_condition": emp.medical_condition,
        
        # Document & Experience fields
        "resume_url": emp.resume_url,
        "salary_slips_url": emp.salary_slips_url,
        "offer_letter_url": emp.offer_letter_url,
        "last_company_name": emp.last_company_name,
        
        # Bank Details
        "bank_name": emp.bank_name,
        "bank_account_number": emp.bank_account_number,
        "bank_ifsc_code": emp.bank_ifsc_code,
        
        # Reporting & Compliance Details
        "assigned_business_unit": emp.assigned_business_unit,
        "reporting_to": emp.reporting_to,
        "reporting_designation": emp.reporting_designation,
        "work_mode": emp.work_mode,
        "ctc": emp.ctc,
        "compliance": emp.compliance,
        
        # System Role (needed by frontend for manager filtering in EmployeeForm)
        "system_role": emp.system_role or "unassigned",
        
        # Asset & System Configuration Details
        "system_assigned": emp.system_assigned,
        "sim_card_assigned": emp.sim_card_assigned,
        "email_id_configured": emp.email_id_configured,
        "linkedin_configured": emp.linkedin_configured,
        "google_sheet_configured": emp.google_sheet_configured,
        "whatsapp_business_configured": emp.whatsapp_business_configured,
        "id_card_admitted": emp.id_card_admitted,
        "insurance_policy_admitted": emp.insurance_policy_admitted,

        # Admin Central — ADD ADMIN DETAILS (4.1)
        "outlook_mail_assigned": emp.outlook_mail_assigned,
        "outlook_mail_id": emp.outlook_mail_id,
        "gmail_configured": emp.gmail_configured,
        "gmail_id": emp.gmail_id,
        "sim_card_number": emp.sim_card_number,
        "monitor_number": emp.monitor_number,
        "keyboard_number": emp.keyboard_number,
        "mouse_number": emp.mouse_number,
        "laptop_number": emp.laptop_number,
        "added_to_biometric": emp.added_to_biometric,
        "added_to_whatsapp_groups": emp.added_to_whatsapp_groups,

        # HR Central fields
        "personal_email": emp.personal_email,
        "personal_mobile": emp.personal_mobile,
        "is_previous_employment_applicable": bool(emp.is_previous_employment_applicable),
        "prev_doj": str(emp.prev_doj) if emp.prev_doj else None,
        "prev_lwd": str(emp.prev_lwd) if emp.prev_lwd else None,
        "last_salary": emp.last_salary,
        "experience_letter_url": emp.experience_letter_url,
        "work_location": emp.work_location,
        "employment_type": emp.employment_type,
        "account_holder_name": emp.account_holder_name,
        "bank_branch": emp.bank_branch,
        "passbook_or_cheque_url": emp.passbook_or_cheque_url,
        "basic_salary": emp.basic_salary,
        "onboarding_checklist": emp.onboarding_checklist,
        "code_of_conduct_form": emp.code_of_conduct_form,
        "date_of_exit": str(emp.date_of_exit) if emp.date_of_exit else None,
        "reason_for_leaving": emp.reason_for_leaving,
        "exit_type": emp.exit_type,
        "reporting_manager_at_exit": emp.reporting_manager_at_exit,
        "eligible_for_rehire": emp.eligible_for_rehire,
        "exit_interview_form": emp.exit_interview_form,
        "hr_exit_checklist": emp.hr_exit_checklist,
        "admin_exit_checklist": emp.admin_exit_checklist,
        "account_exit_checklist": emp.account_exit_checklist,
    }

# ─────────────────────────────────────────────────────────────
# FILE UPLOAD
# ─────────────────────────────────────────────────────────────

@router.post("/upload")
async def upload_employee_file(file: UploadFile = File(...)):
    """
    POST /api/employees/upload
    Uploads a document or photo for an employee.
    Returns the static URL of the uploaded file.
    """
    try:
        url = await upload_to_s3(file, folder="employees")
        
        return JSONResponse(
            status_code=200,
            content=success_response(
                "File uploaded successfully", 
                {"url": url, "filename": file.filename}
            )
        )
    except Exception as exc:
        traceback.print_exc()
        return JSONResponse(
            status_code=500, 
            content=error_response(f"Failed to upload file: {str(exc)}")
        )

# ─────────────────────────────────────────────────────────────
# CREATE EMPLOYEE
# ─────────────────────────────────────────────────────────────

from app.core.security import require_roles

@router.post("", dependencies=[Depends(require_roles(["admin_user", "admin_admin", "super_admin", "hr"]))])
def create_employee(payload: EmployeeCreateRequest, db: Session = Depends(get_db)):
    """
    POST /api/employees
    Creates a new employee record. Allowed roles: HR, Admin, Director.
    """
    try:
        from sqlalchemy import or_
        from app.models.employee import Employee

        dup_filters = []
        if payload.email:
            dup_filters.append(Employee.email == payload.email.strip())
        if payload.contact_number:
            dup_filters.append(Employee.contact_number == payload.contact_number.strip())
        if payload.aadhar_number:
            dup_filters.append(Employee.aadhar_number == payload.aadhar_number.strip())

        if dup_filters:
            existing = db.query(Employee).filter(or_(*dup_filters)).first()
            if existing:
                return JSONResponse(
                    status_code=400,
                    content=error_response("Employee already exists with the same Email ID, Mobile Number, or Aadhaar Number.")
                )

        employee = employee_service.create_employee(db, payload)

        # Doc 4.1: whenever HR adds an employee, Admin receives a notification
        from app.services.notification_service import notify_admins
        full_name = f"{employee.first_name or ''} {employee.last_name or ''}".strip()
        notify_admins(db, f"New employee added: {full_name} ({employee.employee_id}). Admin details pending setup.", link="/admin-central/employee-data")
        db.commit()

        return JSONResponse(
            status_code=201,
            content=success_response("Employee created successfully", {"id": employee.id, "employee_id": employee.employee_id})
        )
    except IntegrityError as exc:
        db.rollback()
        error_msg = str(exc.orig)
        if "Duplicate entry" in error_msg:
            return JSONResponse(status_code=400, content=error_response("An employee with this Employee ID or details already exists. Please try again."))
        elif "cannot be null" in error_msg.lower():
            # Extract the column name from "Column 'gender' cannot be null"
            return JSONResponse(status_code=400, content=error_response(f"Missing mandatory field in database: {error_msg}"))
        return JSONResponse(status_code=400, content=error_response("Database constraint error. Please check all mandatory fields and try again."))
    except Exception as exc:
        db.rollback()
        traceback.print_exc()
        return JSONResponse(status_code=500, content=error_response("Failed to create employee record. Please try again."))

# ─────────────────────────────────────────────────────────────
# EXPORT EMPLOYEES
# ─────────────────────────────────────────────────────────────

from fastapi.responses import StreamingResponse
from datetime import datetime

@router.get("/export")
def export_employees(
    search: Optional[str] = Query(None, description="Search by name, ID, or designation"),
    status: Optional[str] = Query(None, description="Filter by Active or Inactive"),
    designation: Optional[str] = Query(None, description="Filter by designation"),
    min_package: Optional[float] = Query(None, description="Minimum package"),
    max_package: Optional[float] = Query(None, description="Maximum package"),
    blood_group: Optional[str] = Query(None, description="Filter by blood group"),
    sort_by: Optional[str] = Query(None, description="Field to sort by"),
    sort_order: Optional[str] = Query("desc", description="Sort order (asc or desc)"),
    db: Session = Depends(get_db)
):
    """
    GET /api/employees/export
    Exports employees matching filters to an Excel file.
    """
    try:
        employees = employee_service.get_all_employees(
            db, search=search, status=status, designation=designation, 
            min_package=min_package, max_package=max_package, blood_group=blood_group,
            sort_by=sort_by, sort_order=sort_order
        )
        output = employee_service.export_employees_to_excel(employees)
        
        filename = f"employees_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
        
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
    except Exception as exc:
        traceback.print_exc()
        return JSONResponse(status_code=500, content=error_response(str(exc)))

# ─────────────────────────────────────────────────────────────
# LIST EMPLOYEES
# ─────────────────────────────────────────────────────────────

@router.get("")
def list_employees(
    search: Optional[str] = Query(None, description="Search by name, ID, or designation"),
    status: Optional[str] = Query(None, description="Filter by Active or Inactive"),
    designation: Optional[str] = Query(None, description="Filter by designation"),
    min_package: Optional[float] = Query(None, description="Minimum package"),
    max_package: Optional[float] = Query(None, description="Maximum package"),
    blood_group: Optional[str] = Query(None, description="Filter by blood group"),
    sort_by: Optional[str] = Query(None, description="Field to sort by"),
    sort_order: Optional[str] = Query("desc", description="Sort order (asc or desc)"),
    db: Session = Depends(get_db)
):
    """
    GET /api/employees
    Returns a list of all employees based on optional filters.
    """
    try:
        employees = employee_service.get_all_employees(
            db, search=search, status=status, designation=designation, 
            min_package=min_package, max_package=max_package, blood_group=blood_group,
            sort_by=sort_by, sort_order=sort_order
        )
        
        # Auto-heal missing passwords for employees
        from app.services.employee_service import compute_employee_completion
        updated_any = False
        for emp in employees:
            if not emp.employee_password:
                compute_employee_completion(emp, is_final_submit=True)
                if emp.employee_password:
                    updated_any = True
        if updated_any:
            db.commit()
            for emp in employees:
                db.refresh(emp)
        
        data = [serialize_employee(emp) for emp in employees]
        
        return JSONResponse(
            status_code=200,
            content=success_response("Employees fetched successfully", data)
        )
    except Exception as exc:
        traceback.print_exc()
        return JSONResponse(status_code=500, content=error_response(str(exc)))

# ─────────────────────────────────────────────────────────────
# GET SINGLE EMPLOYEE
# ─────────────────────────────────────────────────────────────

@router.get("/{employee_id}")
def get_employee(employee_id: int, db: Session = Depends(get_db)):
    """
    GET /api/employees/{id}
    Returns a single employee's full details.
    """
    try:
        employee = employee_service.get_employee_by_id(db, employee_id)
        if not employee:
            return JSONResponse(status_code=404, content=error_response("Employee not found"))
            
        # Auto-heal password if missing
        if not employee.employee_password:
            from app.services.employee_service import compute_employee_completion
            compute_employee_completion(employee, is_final_submit=True)
            if employee.employee_password:
                db.commit()
                db.refresh(employee)
            
        data = serialize_employee(employee)
        
        return JSONResponse(
            status_code=200,
            content=success_response("Employee fetched successfully", data)
        )
    except Exception as exc:
        traceback.print_exc()
        return JSONResponse(status_code=500, content=error_response(str(exc)))

# ─────────────────────────────────────────────────────────────
# UPDATE EMPLOYEE
# ─────────────────────────────────────────────────────────────

@router.put("/{employee_id}", dependencies=[Depends(require_roles(["admin_user", "admin_admin", "super_admin", "hr"]))])
def update_employee(
    employee_id: int, 
    payload: EmployeeUpdateRequest, 
    db: Session = Depends(get_db)
):
    """
    PUT /api/employees/{id}
    Updates an existing employee. Allowed roles: HR, Admin User, Admin Admin, Super Admin.
    """
    try:
        employee = employee_service.update_employee(db, employee_id, payload)
        if not employee:
            return JSONResponse(status_code=404, content=error_response("Employee not found"))
            
        return JSONResponse(
            status_code=200,
            content=success_response("Employee updated successfully", {"id": employee.id})
        )
    except Exception as exc:
        traceback.print_exc()
        return JSONResponse(status_code=500, content=error_response(str(exc)))

# ─────────────────────────────────────────────────────────────
# DELETE EMPLOYEE
# ─────────────────────────────────────────────────────────────

# ─────────────────────────────────────────────────────────────
# INACTIVATE / EXIT EMPLOYEE (HR Central 3.1.3)
# ─────────────────────────────────────────────────────────────

@router.post("/{employee_id}/inactivate")
def inactivate_employee(
    employee_id: int,
    payload: EmployeeUpdateRequest,
    db: Session = Depends(get_db)
):
    """
    POST /api/employees/{employee_id}/inactivate
    Marks an employee as Inactive, auto-captures reporting_manager_at_exit,
    and saves Exit Details, Exit Interview Form, and Exit Checklists.
    """
    try:
        emp = db.query(Employee).filter(Employee.id == employee_id).first()
        if not emp:
            return JSONResponse(status_code=404, content=error_response("Employee not found"))

        update_data = payload.model_dump(exclude_unset=True)
        emp.status = "Inactive"
        if not emp.reporting_manager_at_exit:
            emp.reporting_manager_at_exit = emp.reporting_to or ""

        for field, value in update_data.items():
            if hasattr(emp, field) and field != "status":
                setattr(emp, field, value)

        db.commit()
        db.refresh(emp)

        # Doc 4.1: when an employee's status changes to Inactive (exit), notify Admin
        # identifying the exited employee
        from app.services.notification_service import notify_admins
        from app.models.notification import Notification
        full_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip()
        exit_link = f"/employees?exitChecklist={emp.id}"
        exit_msg = f"HR inactivated {full_name} ({emp.employee_id}). Please complete your Exit Checklist."
        notify_admins(db, exit_msg, link=exit_link)
        account_users = db.query(Employee).filter(Employee.system_role == "account_user", Employee.status == "Active").all()
        for acc_emp in account_users:
            acc_name = f"{acc_emp.first_name or ''} {acc_emp.last_name or ''}".strip()
            if acc_name:
                db.add(Notification(employee_name=acc_name, message=exit_msg, link=exit_link))
        db.commit()

        return JSONResponse(
            status_code=200,
            content=success_response("Employee inactivated and exit details saved.", serialize_employee(emp))
        )
    except Exception as exc:
        db.rollback()
        traceback.print_exc()
        return JSONResponse(status_code=500, content=error_response(str(exc)))


# ─────────────────────────────────────────────────────────────
# PROFILE PHOTO (doc 1: account holder may edit their own picture)
# ─────────────────────────────────────────────────────────────

class PhotoUpdatePayload(PydanticBaseModel):
    photo_url: Optional[str] = None


@router.put("/{employee_id}/photo")
def update_profile_photo(employee_id: int, payload: PhotoUpdatePayload, db: Session = Depends(get_db), authorization: Optional[str] = Header(None)):
    """
    PUT /api/employees/{id}/photo
    Allows the account holder to update their own profile picture,
    or Admin/HR to update any employee's picture.
    """
    from fastapi import HTTPException
    from jose import jwt as jose_jwt, JWTError
    from app.core.config import settings as app_settings

    # Resolve current user identity from the JWT
    current_emp = None
    if authorization and authorization.replace("Bearer ", "").strip():
        token = authorization.replace("Bearer ", "").strip()
        if token.count(".") == 2:
            try:
                token_payload = jose_jwt.decode(token, app_settings.JWT_SECRET_KEY, algorithms=[app_settings.JWT_ALGORITHM])
                sub = token_payload.get("sub")
                if sub:
                    current_emp = db.query(Employee).filter(
                        (Employee.employee_id == sub) | (Employee.email == sub)
                    ).first()
            except (JWTError, Exception):
                current_emp = None

    role = None
    try:
        from app.core.security import get_current_user_system_role
        role = get_current_user_system_role(authorization=authorization, db=db)
    except Exception:
        role = None

    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))

    is_self = current_emp is not None and current_emp.id == emp.id
    is_privileged = role in ("super_admin", "admin_admin", "admin_user", "hr", "account_user")

    if not (is_self or is_privileged):
        raise HTTPException(status_code=403, detail="You can only update your own profile picture.")

    emp.photo_url = payload.photo_url
    db.commit()
    db.refresh(emp)
    return JSONResponse(
        status_code=200,
        content=success_response("Profile picture updated", {"photo_url": emp.photo_url})
    )


# ─────────────────────────────────────────────────────────────
# ADMIN CENTRAL 4.1 — ADD / EDIT ADMIN DETAILS
# ─────────────────────────────────────────────────────────────

class AdminDetailsPayload(PydanticBaseModel):
    outlook_mail_assigned: Optional[str] = None      # Yes | No | NA
    outlook_mail_id: Optional[str] = None
    sim_card_assigned: Optional[str] = None          # Yes | No
    sim_card_number: Optional[str] = None            # from in-store SIM inventory
    gmail_configured: Optional[str] = None           # Yes | No | NA
    gmail_id: Optional[str] = None
    whatsapp_business_configured: Optional[str] = None  # Yes | No
    system_assigned: Optional[str] = None            # Yes | No
    monitor_number: Optional[str] = None             # entry or NA
    keyboard_number: Optional[str] = None            # RM code from keyboard inventory
    mouse_number: Optional[str] = None               # RM code from mouse inventory
    laptop_number: Optional[str] = None              # RM code from system inventory
    google_sheet_configured: Optional[str] = None    # Yes | No
    linkedin_configured: Optional[str] = None        # Yes | No | NA
    added_to_biometric: Optional[str] = None         # Yes | No | NA
    added_to_whatsapp_groups: Optional[str] = None   # Yes | No | NA
    insurance_policy_admitted: Optional[str] = None  # Yes | No | NA
    id_card_admitted: Optional[str] = None           # Yes | No

    class Config:
        protected_namespaces = ()


# Fields where a "No" keeps the employee's profile status "In Process"
_ADMIN_ALLOCATION_FIELDS = [
    "outlook_mail_assigned", "sim_card_assigned", "gmail_configured",
    "whatsapp_business_configured", "system_assigned", "google_sheet_configured",
    "linkedin_configured", "added_to_biometric", "added_to_whatsapp_groups",
    "insurance_policy_admitted", "id_card_admitted",
]


@router.get("/{employee_id}/admin-details", dependencies=[Depends(require_roles(["hr", "admin_user", "admin_admin", "super_admin"]))])
def get_admin_details(employee_id: int, db: Session = Depends(get_db)):
    """
    GET /api/employees/{id}/admin-details
    HR has read-only access to admin details; Admin users can edit (handled by PUT roles).
    """
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        return JSONResponse(status_code=404, content=error_response("Employee not found"))
    data = {
        "profile_status_admin": emp.profile_status_admin,
        "completion_percentage_admin": emp.completion_percentage_admin,
        "outlook_mail_assigned": emp.outlook_mail_assigned,
        "outlook_mail_id": emp.outlook_mail_id,
        "sim_card_assigned": emp.sim_card_assigned,
        "sim_card_number": emp.sim_card_number,
        "gmail_configured": emp.gmail_configured,
        "gmail_id": emp.gmail_id,
        "whatsapp_business_configured": emp.whatsapp_business_configured,
        "system_assigned": emp.system_assigned,
        "monitor_number": emp.monitor_number,
        "keyboard_number": emp.keyboard_number,
        "mouse_number": emp.mouse_number,
        "laptop_number": emp.laptop_number,
        "google_sheet_configured": emp.google_sheet_configured,
        "linkedin_configured": emp.linkedin_configured,
        "added_to_biometric": emp.added_to_biometric,
        "added_to_whatsapp_groups": emp.added_to_whatsapp_groups,
        "insurance_policy_admitted": emp.insurance_policy_admitted,
        "id_card_admitted": emp.id_card_admitted,
    }
    return JSONResponse(status_code=200, content=success_response("Admin details fetched", data))


@router.put("/{employee_id}/admin-details", dependencies=[Depends(require_roles(["admin_user", "admin_admin", "super_admin"]))])
def update_admin_details(employee_id: int, payload: AdminDetailsPayload, db: Session = Depends(get_db)):
    """
    PUT /api/employees/{id}/admin-details
    Only Admin roles may edit. If ANY applicable setup/allocation field is marked "No",
    the employee's profile status remains "In Process".
    """
    try:
        emp = db.query(Employee).filter(Employee.id == employee_id).first()
        if not emp:
            return JSONResponse(status_code=404, content=error_response("Employee not found"))

        prev_assets = {
            "sim_card_number": emp.sim_card_number,
            "laptop_number": emp.laptop_number,
            "keyboard_number": emp.keyboard_number,
            "mouse_number": emp.mouse_number,
        }

        update_data = payload.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(emp, field, (value.strip() if isinstance(value, str) else value))

        # Keep Inventory tables synced when assets are assigned/changed from Admin Details
        from app.models.inventory import InventorySIMCard, InventorySystem, InventoryKeyboard, InventoryMouse
        emp_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip() or emp.employee_id

        asset_specs = [
            ("sim_card_number", InventorySIMCard, "sim_number", True),
            ("laptop_number", InventorySystem, "rm_code", False),
            ("keyboard_number", InventoryKeyboard, "rm_code", False),
            ("mouse_number", InventoryMouse, "rm_code", False),
        ]
        for emp_field, model, code_col, is_sim in asset_specs:
            if emp_field not in update_data:
                continue
            old_code = (prev_assets.get(emp_field) or "").strip()
            new_code = (getattr(emp, emp_field) or "").strip()
            if old_code == new_code:
                continue
            col_attr = getattr(model, code_col)
            # Release previous asset held by this employee if changed
            if old_code and old_code.upper() != "NA":
                old_row = db.query(model).filter(col_attr == old_code).first()
                if old_row and old_row.current_user_id == emp.employee_id:
                    if is_sim:
                        old_row.previous_user_3 = old_row.previous_user_2
                        old_row.previous_user_2 = old_row.previous_user_1
                        old_row.previous_user_1 = emp_name
                    else:
                        old_row.previous_user_name = emp_name
                    old_row.current_user_id = None
                    old_row.current_user_name = None
                    if getattr(old_row, "status", "In Store") not in {"Under Repair", "Discarded"}:
                        old_row.status = "In Store"
            # Assign new asset if valid (not blank / NA)
            if new_code and new_code.upper() != "NA":
                new_row = db.query(model).filter(col_attr == new_code).first()
                if new_row and getattr(new_row, "status", "In Store") not in {"Under Repair", "Discarded"}:
                    if new_row.current_user_id and new_row.current_user_id != emp.employee_id:
                        old_holder = db.query(Employee).filter(Employee.employee_id == new_row.current_user_id).first()
                        if old_holder and getattr(old_holder, emp_field, None) == new_code:
                            setattr(old_holder, emp_field, None)
                        leaving = new_row.current_user_name or new_row.current_user_id
                        if is_sim:
                            new_row.previous_user_3 = new_row.previous_user_2
                            new_row.previous_user_2 = new_row.previous_user_1
                            new_row.previous_user_1 = leaving
                        else:
                            new_row.previous_user_name = leaving
                    new_row.current_user_id = emp.employee_id
                    new_row.current_user_name = emp_name
                    new_row.status = "Assigned"
                    if is_sim:
                        new_row.bu = emp.assigned_business_unit or new_row.bu

        # Profile status rule (doc 4.1): any "No" -> profile remains In Process
        any_no = any(
            (getattr(emp, f) or "").strip().lower() == "no"
            for f in _ADMIN_ALLOCATION_FIELDS
        )
        if any_no:
            emp.profile_status_admin = "In Progress"
            emp.profile_status = "In Progress"
            emp.completion_percentage_admin = 70
        else:
            emp.profile_status_admin = "Completed"
            emp.completion_percentage_admin = 100
            # overall profile completes only if HR side is done too
            if emp.profile_status_hr == "Completed":
                emp.profile_status = "Completed"
                emp.completion_percentage = 100

        db.commit()
        db.refresh(emp)
        return JSONResponse(
            status_code=200,
            content=success_response(
                "Admin details saved. Profile status: " + ("In Process (some allocations marked No)" if any_no else "Completed"),
                {
                    "profile_status_admin": emp.profile_status_admin,
                    "completion_percentage_admin": emp.completion_percentage_admin,
                    "profile_status": emp.profile_status,
                },
            )
        )
    except Exception as exc:
        db.rollback()
        traceback.print_exc()
        return JSONResponse(status_code=500, content=error_response(str(exc)))


# ─────────────────────────────────────────────────────────────
# ADMIN CENTRAL 4.2 — ADMIN EMPLOYEE EXIT CHECKLIST
# ─────────────────────────────────────────────────────────────

class AdminExitChecklistPayload(PydanticBaseModel):
    checklist: dict  # item -> "Yes" | "No" | "NA"
    return_assets: Optional[bool] = True  # release returned assets back to In Store


@router.put("/{employee_id}/admin-exit-checklist", dependencies=[Depends(require_roles(["admin_user", "admin_admin", "super_admin"]))])
def update_admin_exit_checklist(employee_id: int, payload: AdminExitChecklistPayload, db: Session = Depends(get_db)):
    """
    PUT /api/employees/{id}/admin-exit-checklist
    Saves the Admin Employee Exit Checklist (HR checklist stays read-only),
    and releases returned assets (SIM/system/keyboard/mouse) back to the store.
    """
    import json
    try:
        emp = db.query(Employee).filter(Employee.id == employee_id).first()
        if not emp:
            return JSONResponse(status_code=404, content=error_response("Employee not found"))

        emp.admin_exit_checklist = json.dumps(payload.checklist)

        released = []
        if payload.return_assets:
            from app.models.inventory import InventorySIMCard, InventorySystem, InventoryKeyboard, InventoryMouse

            def _release(row, name_field):
                if row and row.current_user_name:
                    if hasattr(row, "previous_user_name"):
                        row.previous_user_name = row.current_user_name
                    row.current_user_id = None
                    setattr(row, name_field, None)
                    if getattr(row, "status", "In Store") not in {"Under Repair", "Discarded"}:
                        row.status = "In Store"
                    return True
                return False

            if emp.sim_card_number:
                sim = db.query(InventorySIMCard).filter(InventorySIMCard.sim_number == emp.sim_card_number).first()
                emp_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip()
                if _release(sim, "current_user_name"):
                    # shift SIM previous-user history
                    sim.previous_user_3 = sim.previous_user_2
                    sim.previous_user_2 = sim.previous_user_1
                    sim.previous_user_1 = emp_name
                    released.append(f"SIM {emp.sim_card_number}")

            if emp.laptop_number:
                sys_row = db.query(InventorySystem).filter(InventorySystem.rm_code == emp.laptop_number).first()
                if _release(sys_row, "current_user_name"):
                    released.append(f"System {emp.laptop_number}")

            if emp.keyboard_number:
                kb = db.query(InventoryKeyboard).filter(InventoryKeyboard.rm_code == emp.keyboard_number).first()
                if _release(kb, "current_user_name"):
                    released.append(f"Keyboard {emp.keyboard_number}")

            if emp.mouse_number:
                ms = db.query(InventoryMouse).filter(InventoryMouse.rm_code == emp.mouse_number).first()
                if _release(ms, "current_user_name"):
                    released.append(f"Mouse {emp.mouse_number}")

        db.commit()
        db.refresh(emp)
        message = "Admin exit checklist saved."
        if released:
            message += " Returned to store: " + ", ".join(released) + "."
        return JSONResponse(status_code=200, content=success_response(message, {"released_assets": released}))
    except Exception as exc:
        db.rollback()
        traceback.print_exc()
        return JSONResponse(status_code=500, content=error_response(str(exc)))


@router.post("/me/code-of-conduct")
def submit_my_code_of_conduct(
    payload: dict,
    db: Session = Depends(get_db),
    authorization: Optional[str] = Header(None),
):
    """
    Allows the logged-in employee to submit/acknowledge their Code of Conduct form
    and sends a bell-icon notification to all active HR users.
    """
    try:
        from datetime import date
        import json
        from jose import jwt as jose_jwt
        from app.core.config import settings as app_settings
        from app.models.notification import Notification

        if not authorization or not authorization.startswith("Bearer "):
            return JSONResponse(status_code=401, content=error_response("Unauthorized"))
        token = authorization.split(" ", 1)[1].strip()
        auth_user = jose_jwt.decode(token, app_settings.JWT_SECRET_KEY, algorithms=[app_settings.JWT_ALGORITHM])
        if not auth_user:
            return JSONResponse(status_code=401, content=error_response("Invalid token"))

        sub = auth_user.get("sub")
        emp = None
        if sub:
            emp = db.query(Employee).filter(
                (Employee.employee_id == sub) | (Employee.email == sub)
            ).first()
        if not emp and auth_user.get("id"):
            emp = db.query(Employee).filter(Employee.id == auth_user["id"]).first()
        if not emp and auth_user.get("employee_id"):
            emp = db.query(Employee).filter(Employee.employee_id == auth_user["employee_id"]).first()
        if not emp:
            return JSONResponse(status_code=404, content=error_response("Employee not found"))

        emp_full_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip() or emp.employee_id
        coc_data = {
            "acknowledged": bool(payload.get("acknowledged", True)),
            "employee_signature": payload.get("employee_signature") or emp_full_name,
            "signed_date": payload.get("signed_date") or str(date.today()),
            "remarks": payload.get("remarks") or "",
        }
        emp.code_of_conduct_form = json.dumps(coc_data)

        try:
            checklist = json.loads(emp.onboarding_checklist) if emp.onboarding_checklist else {}
            if not isinstance(checklist, dict):
                checklist = {}
        except Exception:
            checklist = {}
        checklist["code_of_conduct"] = "Yes"
        emp.onboarding_checklist = json.dumps(checklist)

        hr_users = (
            db.query(Employee)
            .filter(Employee.system_role == "hr", Employee.status == "Active")
            .all()
        )
        for hr_emp in hr_users:
            hr_name = f"{hr_emp.first_name or ''} {hr_emp.last_name or ''}".strip()
            if hr_name:
                db.add(
                    Notification(
                        employee_name=hr_name,
                        message=f"Code of Conduct submitted by {emp_full_name} ({emp.employee_id})",
                        link=f"/employees/onboarding-checklist/{emp.id}",
                    )
                )

        db.commit()
        db.refresh(emp)
        return JSONResponse(
            status_code=200,
            content=success_response("Code of Conduct submitted successfully", {"code_of_conduct_form": emp.code_of_conduct_form}),
        )
    except Exception as exc:
        db.rollback()
        traceback.print_exc()
        return JSONResponse(status_code=500, content=error_response(str(exc)))
