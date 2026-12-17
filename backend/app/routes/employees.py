from fastapi import APIRouter, Depends, Query, File, UploadFile
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import Optional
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
        employee = employee_service.create_employee(db, payload)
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

@router.delete("/{employee_id}", dependencies=[Depends(require_roles(["admin_admin", "super_admin", "hr"]))])
def delete_employee(employee_id: int, db: Session = Depends(get_db)):
    """
    DELETE /api/employees/{id}
    Deletes an employee from the system.
    """
    try:
        success = employee_service.delete_employee(db, employee_id)
        if not success:
            return JSONResponse(status_code=404, content=error_response("Employee not found"))
            
        return JSONResponse(
            status_code=200,
            content=success_response("Employee deleted successfully")
        )
    except Exception as exc:
        traceback.print_exc()
        return JSONResponse(status_code=500, content=error_response(str(exc)))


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
        return JSONResponse(
            status_code=200,
            content=success_response("Employee inactivated and exit details saved.", serialize_employee(emp))
        )
    except Exception as exc:
        db.rollback()
        traceback.print_exc()
        return JSONResponse(status_code=500, content=error_response(str(exc)))
