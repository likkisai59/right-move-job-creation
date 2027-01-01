from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from typing import Optional
import datetime as dt
import re
from enum import Enum


class EmployeeStatus(str, Enum):
    ACTIVE = "Active"
    INACTIVE = "Inactive"


class EmployeeBase(BaseModel):
    """
    Base schema containing all common employee fields.
    """
    is_final_submit: Optional[bool] = False
    is_draft: Optional[bool] = False
    
    # Personal details
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    blood_group: Optional[str] = None
    gender: Optional[str] = None
    country_code: Optional[str] = None
    contact_number: Optional[str] = None
    email: Optional[str] = None
    permanent_address: Optional[str] = None
    current_address: Optional[str] = None
    designation: Optional[str] = None
    date_of_joining: Optional[dt.date] = None
    package: Optional[float] = None
    status: Optional[EmployeeStatus] = None
    profile_status: Optional[str] = "Draft"
    completion_percentage: Optional[int] = 0
    profile_status_hr: Optional[str] = "Draft"
    completion_percentage_hr: Optional[int] = 0
    profile_status_admin: Optional[str] = "Draft"
    completion_percentage_admin: Optional[int] = 0
    last_working_date: Optional[dt.date] = None
    exit_type: Optional[str] = None
    date: Optional[dt.date] = None

    # New fields
    date_of_birth: Optional[dt.date] = None
    countrycode_office_contact: Optional[str] = None
    contact_number_office: Optional[str] = None
    countrycode_emergency_contact: Optional[str] = None
    emergency_contact_number: Optional[str] = None
    aadhar_number: Optional[str] = None
    aadhar_url: Optional[str] = None
    pan_number: Optional[str] = None
    pan_url: Optional[str] = None
    marksheet_10th_url: Optional[str] = None
    marksheet_12th_url: Optional[str] = None
    marksheet_graduation_url: Optional[str] = None
    present_address_proof_url: Optional[str] = None
    permanent_address_proof_url: Optional[str] = None
    photo_url: Optional[str] = None
    medical_condition: Optional[str] = None
    resume_url: Optional[str] = None
    salary_slips_url: Optional[str] = None
    offer_letter_url: Optional[str] = None
    last_company_name: Optional[str] = None

    # Bank Details
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_ifsc_code: Optional[str] = None

    # Reporting & Compliance Details
    assigned_business_unit: Optional[str] = None
    reporting_to: Optional[str] = None
    reporting_designation: Optional[str] = None
    work_mode: Optional[str] = None
    ctc: Optional[float] = None
    compliance: Optional[str] = None
    system_role: Optional[str] = "unassigned"

    # Asset & System Configuration Details
    system_assigned: Optional[str] = None
    sim_card_assigned: Optional[str] = None
    email_id_configured: Optional[str] = None
    linkedin_configured: Optional[str] = None
    google_sheet_configured: Optional[str] = None
    whatsapp_business_configured: Optional[str] = None
    id_card_admitted: Optional[str] = None
    insurance_policy_admitted: Optional[str] = None
    employee_password: Optional[str] = None

    # HR Central fields
    personal_email: Optional[str] = None
    personal_mobile: Optional[str] = None
    is_previous_employment_applicable: Optional[bool] = None
    prev_doj: Optional[date] = None
    prev_lwd: Optional[date] = None
    last_salary: Optional[float] = None
    experience_letter_url: Optional[str] = None
    work_location: Optional[str] = None
    employment_type: Optional[str] = None
    account_holder_name: Optional[str] = None
    bank_branch: Optional[str] = None
    passbook_or_cheque_url: Optional[str] = None
    basic_salary: Optional[float] = None
    onboarding_checklist: Optional[str] = None
    code_of_conduct_form: Optional[str] = None
    date_of_exit: Optional[dt.date] = None
    reason_for_leaving: Optional[str] = None
    reporting_manager_at_exit: Optional[str] = None
    eligible_for_rehire: Optional[str] = None
    exit_interview_form: Optional[str] = None
    hr_exit_checklist: Optional[str] = None
    admin_exit_checklist: Optional[str] = None
    account_exit_checklist: Optional[str] = None

    # ─────────────────────────────────────────────────────────────
    # DUAL-LAYER BACKEND VALIDATORS
    # ─────────────────────────────────────────────────────────────

    @field_validator('status', mode='before')
    @classmethod
    def validate_status(cls, v):
        if not v or not str(v).strip():
            return None
        return v

    @field_validator('email', mode='before')
    @classmethod
    def validate_email(cls, v):
        if v and str(v).strip():
            from app.utils.email_validator import validate_and_normalize_email
            return validate_and_normalize_email(str(v))
        return v

    @field_validator('contact_number', 'contact_number_office', 'emergency_contact_number', mode='before')
    @classmethod
    def validate_phone_numbers(cls, v):
        if v and str(v).strip():
            val = str(v).strip()
            if not re.match(r"^\d{10}$", val):
                raise ValueError("Phone number must be exactly 10 digits")
        return v

    @field_validator('aadhar_number', mode='before')
    @classmethod
    def validate_aadhar_number(cls, v):
        if v and str(v).strip():
            val = str(v).strip()
            if not re.match(r"^\d{12}$", val):
                raise ValueError("Aadhar number must be exactly 12 digits")
        return v

    @field_validator('pan_number', mode='before')
    @classmethod
    def validate_pan_number(cls, v):
        if v and str(v).strip():
            val = str(v).strip().upper()
            if not re.match(r"^[A-Z]{5}[0-9]{4}[A-Z]{1}$", val):
                raise ValueError("Invalid PAN format. Example: DAHPN8767B")
            return val
        return v

    @field_validator('bank_ifsc_code', mode='before')
    @classmethod
    def validate_ifsc_code(cls, v):
        if v and str(v).strip():
            val = str(v).strip().upper()
            if not re.match(r"^[A-Z]{4}0[A-Z0-9]{6}$", val):
                raise ValueError("Invalid IFSC code format (e.g. SBIN0001234)")
            return val
        return v

    # HR Central fields
    personal_email: Optional[str] = None
    personal_mobile: Optional[str] = None
    is_previous_employment_applicable: Optional[bool] = False
    prev_doj: Optional[date] = None
    prev_lwd: Optional[date] = None
    last_salary: Optional[float] = None
    experience_letter_url: Optional[str] = None
    work_location: Optional[str] = None
    employment_type: Optional[str] = None
    account_holder_name: Optional[str] = None
    bank_branch: Optional[str] = None
    passbook_or_cheque_url: Optional[str] = None
    basic_salary: Optional[float] = None
    onboarding_checklist: Optional[str] = None
    code_of_conduct_form: Optional[str] = None
    date_of_exit: Optional[dt.date] = None
    reason_for_leaving: Optional[str] = None
    reporting_manager_at_exit: Optional[str] = None
    eligible_for_rehire: Optional[str] = None
    exit_interview_form: Optional[str] = None
    hr_exit_checklist: Optional[str] = None
    admin_exit_checklist: Optional[str] = None
    account_exit_checklist: Optional[str] = None


class EmployeeCreateRequest(EmployeeBase):
    """
    Schema for creating a new employee.
    If is_draft is True, allows saving with minimum info (at least first_name).
    If is_draft is False (default / HR Submit), enforces all 11 HR mandatory fields:
      first_name, last_name, gender, date_of_birth, email, contact_number,
      current_address, permanent_address, aadhar_number, pan_number, date_of_joining.
    Also enforces last_working_date when status is Inactive.
    """
    @model_validator(mode='after')
    def validate_employee_submission(self) -> 'EmployeeCreateRequest':
        if self.is_draft:
            if not self.first_name or not str(self.first_name).strip():
                raise ValueError("First name is required to save as draft")
            return self

        mandatory_fields = [
            ("first_name", "First name"),
            ("last_name", "Last name"),
            ("gender", "Gender"),
            ("date_of_birth", "Date of birth"),
            ("email", "Email"),
            ("contact_number", "Contact number"),
            ("blood_group", "Blood group"),
            ("emergency_contact_number", "Emergency contact number"),
            ("medical_condition", "Medical condition"),
            ("aadhar_number", "Aadhar number"),
            ("aadhar_url", "Aadhar URL"),
            ("pan_number", "PAN number"),
            ("pan_url", "PAN URL"),
            ("photo_url", "Photo URL"),
        ]

        missing = []
        for attr, label in mandatory_fields:
            val = getattr(self, attr, None)
            if val is None or (isinstance(val, str) and not str(val).strip()):
                missing.append(label)

        if missing:
            raise ValueError(f"Mandatory fields required: {', '.join(missing)}")

        if self.status and (self.status == EmployeeStatus.INACTIVE or str(self.status).lower() == "inactive"):
            if not self.last_working_date:
                raise ValueError("Last working date is required when status is Inactive")

        return self


class EmployeeUpdateRequest(BaseModel):
    """
    Schema for updating an existing employee.
    All fields are optional because the user might only update some of them.
    """
    is_final_submit: Optional[bool] = False
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    blood_group: Optional[str] = None
    gender: Optional[str] = None
    country_code: Optional[str] = None
    contact_number: Optional[str] = None
    email: Optional[str] = None
    permanent_address: Optional[str] = None
    current_address: Optional[str] = None
    designation: Optional[str] = None
    date_of_joining: Optional[dt.date] = None
    package: Optional[float] = None
    status: Optional[EmployeeStatus] = None
    profile_status_hr: Optional[str] = None
    completion_percentage_hr: Optional[int] = None
    profile_status_admin: Optional[str] = None
    completion_percentage_admin: Optional[int] = None
    last_working_date: Optional[dt.date] = None
    exit_type: Optional[str] = None
    date: Optional[dt.date] = None

    # New fields
    date_of_birth: Optional[dt.date] = None
    countrycode_office_contact: Optional[str] = None
    contact_number_office: Optional[str] = None
    countrycode_emergency_contact: Optional[str] = None
    emergency_contact_number: Optional[str] = None
    aadhar_number: Optional[str] = None
    aadhar_url: Optional[str] = None
    pan_number: Optional[str] = None
    pan_url: Optional[str] = None
    marksheet_10th_url: Optional[str] = None
    marksheet_12th_url: Optional[str] = None
    marksheet_graduation_url: Optional[str] = None
    present_address_proof_url: Optional[str] = None
    permanent_address_proof_url: Optional[str] = None
    photo_url: Optional[str] = None
    medical_condition: Optional[str] = None
    resume_url: Optional[str] = None
    salary_slips_url: Optional[str] = None
    offer_letter_url: Optional[str] = None
    last_company_name: Optional[str] = None

    # Bank Details
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_ifsc_code: Optional[str] = None

    # Reporting & Compliance Details
    assigned_business_unit: Optional[str] = None
    reporting_to: Optional[str] = None
    reporting_designation: Optional[str] = None
    work_mode: Optional[str] = None
    ctc: Optional[float] = None
    compliance: Optional[str] = None

    # Asset & System Configuration Details
    system_assigned: Optional[str] = None
    sim_card_assigned: Optional[str] = None
    email_id_configured: Optional[str] = None
    linkedin_configured: Optional[str] = None
    google_sheet_configured: Optional[str] = None
    whatsapp_business_configured: Optional[str] = None
    id_card_admitted: Optional[str] = None
    insurance_policy_admitted: Optional[str] = None
    employee_password: Optional[str] = None

    # HR Central fields
    personal_email: Optional[str] = None
    personal_mobile: Optional[str] = None
    is_previous_employment_applicable: Optional[bool] = None
    prev_doj: Optional[date] = None
    prev_lwd: Optional[date] = None
    last_salary: Optional[float] = None
    experience_letter_url: Optional[str] = None
    work_location: Optional[str] = None
    employment_type: Optional[str] = None
    account_holder_name: Optional[str] = None
    bank_branch: Optional[str] = None
    passbook_or_cheque_url: Optional[str] = None
    basic_salary: Optional[float] = None
    onboarding_checklist: Optional[str] = None
    code_of_conduct_form: Optional[str] = None
    date_of_exit: Optional[dt.date] = None
    reason_for_leaving: Optional[str] = None
    reporting_manager_at_exit: Optional[str] = None
    eligible_for_rehire: Optional[str] = None
    exit_interview_form: Optional[str] = None
    hr_exit_checklist: Optional[str] = None
    admin_exit_checklist: Optional[str] = None
    account_exit_checklist: Optional[str] = None


class EmployeeResponse(EmployeeBase):
    """
    Schema for returning employee data back to the frontend.
    Includes database-generated fields like id and employee_id.
    """
    id: int
    employee_id: str

    # This tells Pydantic to read data even if it's an ORM model (SQLAlchemy)
    # instead of a regular dictionary.
    model_config = ConfigDict(from_attributes=True)
