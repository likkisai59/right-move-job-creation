from sqlalchemy import Column, Integer, String, DateTime, Date, Float, Enum, func, Boolean
from sqlalchemy.orm import relationship
from app.core.database import Base

class Employee(Base):
    """
    Represents an employee registered in the system.
    Table name: employees
    """
    __tablename__ = "employees"

    # Primary key — auto-incremented internal ID
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)

    # Auto-generated employee code e.g. RM0001
    employee_id = Column(String(50), unique=True, nullable=False, index=True)

    # Personal details
    first_name= Column(String(255), nullable= False)
    last_name= Column(String(255), nullable=False)
    blood_group= Column(String(10), nullable=False)
    gender= Column(Enum('Male','Female','Other',name='gender'), nullable=False)
    country_code= Column(String(10), nullable=True)
    contact_number= Column(String(255), nullable=False)
    email= Column(String(255), nullable=False) 
    permanent_address= Column(String(255), nullable=True) 
    current_address= Column(String(255), nullable=True) 
    
    # Job details
    designation= Column(String(255), nullable=True)
    date_of_joining= Column(Date, nullable=True)
    package= Column(Float, nullable=True)        # Annual package (numeric)

    # Status: Active or Inactive
    status= Column(Enum('Active', 'Inactive', name='employee_status'), nullable=True, default="Active")

    # Draft / Profile Status tracking
    profile_status= Column(Enum('Draft', 'In Progress', 'Completed', name='employee_profile_status'), nullable=False, default="Draft")
    completion_percentage = Column(Integer, nullable=False, default=0)

    # System RBAC Role (unassigned, user, leader, hr, admin_user, admin_admin, super_admin)
    system_role = Column(String(50), nullable=False, default="unassigned")

    # HR completion tracking
    profile_status_hr = Column(Enum('Draft', 'In Progress', 'Completed', name='employee_profile_status_hr'), nullable=False, default="Draft")
    completion_percentage_hr = Column(Integer, nullable=False, default=0)

    # ADMIN completion tracking
    profile_status_admin = Column(Enum('Draft', 'In Progress', 'Completed', name='employee_profile_status_admin'), nullable=False, default="Draft")
    completion_percentage_admin = Column(Integer, nullable=False, default=0)

    # Only filled when employee leaves — nullable by default
    last_working_date= Column(Date, nullable=True)
    exit_type = Column(String(50), nullable=True)

    # Date of Employee Creation
    date = Column(Date, nullable=True)

    # Relationships to the new Attendance module tables
    attendance_records = relationship("Attendance", back_populates="employee", cascade="all, delete-orphan")
    leave_records = relationship("Leave", back_populates="employee", cascade="all, delete-orphan")

    # Additional Personal & Verification details
    date_of_birth= Column(Date, nullable=True)
    countrycode_office_contact= Column(String(10), nullable=True)
    contact_number_office= Column(String(255), nullable=True)
    countrycode_emergency_contact= Column(String(10), nullable=True)
    emergency_contact_number= Column(String(255), nullable=False)
    aadhar_number= Column(String(255), nullable=False)
    aadhar_url= Column(String(255), nullable=False)
    pan_number= Column(String(255), nullable=False)
    pan_url= Column(String(255), nullable=False)
    marksheet_10th_url= Column(String(255), nullable=True)
    marksheet_12th_url= Column(String(255), nullable=True)
    marksheet_graduation_url= Column(String(255), nullable=True)
    present_address_proof_url= Column(String(255), nullable=True)
    permanent_address_proof_url= Column(String(255), nullable=True)
    photo_url= Column(String(255), nullable=False)
    medical_condition= Column(String(255), nullable=False)

    # Experience & Employment verification details
    resume_url= Column(String(255), nullable=True)
    salary_slips_url= Column(String(255), nullable=True)
    offer_letter_url= Column(String(255), nullable=True)
    last_company_name= Column(String(255), nullable=True)

    # Bank Details
    bank_name= Column(String(255), nullable=True)
    bank_account_number= Column(String(255), nullable=True)
    bank_ifsc_code= Column(String(100), nullable=True)

    # Reporting & Compliance Details
    assigned_business_unit = Column(String(255), nullable=True)
    reporting_to = Column(String(255), nullable=True)
    reporting_designation = Column(String(255), nullable=True)
    work_mode = Column(String(255), nullable=True)
    ctc = Column(Float, nullable=True)
    compliance = Column(String(255), nullable=True)

    # Asset & System Configuration Details
    system_assigned = Column(String(50), nullable=True)
    sim_card_assigned = Column(String(50), nullable=True)
    email_id_configured = Column(String(50), nullable=True)
    linkedin_configured = Column(String(50), nullable=True)
    google_sheet_configured = Column(String(50), nullable=True)
    whatsapp_business_configured = Column(String(50), nullable=True)
    id_card_admitted = Column(String(50), nullable=True)
    insurance_policy_admitted = Column(String(50), nullable=True)

    # Admin Central — ADD ADMIN DETAILS (4.1)
    outlook_mail_assigned = Column(String(10), nullable=True)   # Yes | No | NA
    outlook_mail_id = Column(String(255), nullable=True)
    gmail_configured = Column(String(10), nullable=True)        # Yes | No | NA
    gmail_id = Column(String(255), nullable=True)
    sim_card_number = Column(String(50), nullable=True)         # from in-store SIM inventory
    monitor_number = Column(String(50), nullable=True)          # entry or NA
    keyboard_number = Column(String(50), nullable=True)         # RM code from keyboard inventory
    mouse_number = Column(String(50), nullable=True)            # RM code from mouse inventory
    laptop_number = Column(String(50), nullable=True)           # RM code from system inventory
    added_to_biometric = Column(String(10), nullable=True)      # Yes | No | NA
    added_to_whatsapp_groups = Column(String(10), nullable=True)  # Yes | No | NA

    # Generated login credentials
    employee_password = Column(String(255), nullable=True)
    
    # Authentication & Security
    is_first_login = Column(Boolean, default=True, nullable=False)
    otp_code = Column(String(10), nullable=True)
    otp_expiry = Column(DateTime, nullable=True)

    # HR Central — Personal & Previous Employment Details
    personal_email = Column(String(255), nullable=True)
    personal_mobile = Column(String(50), nullable=True)
    is_previous_employment_applicable = Column(Boolean, default=False, nullable=False)
    prev_doj = Column(Date, nullable=True)
    prev_lwd = Column(Date, nullable=True)
    last_salary = Column(Float, nullable=True)
    experience_letter_url = Column(String(255), nullable=True)

    # HR Central — Employment & Finance Details
    work_location = Column(String(255), nullable=True)
    employment_type = Column(String(50), nullable=True)  # Full-time | Contractual
    account_holder_name = Column(String(255), nullable=True)
    bank_branch = Column(String(255), nullable=True)
    passbook_or_cheque_url = Column(String(255), nullable=True)
    basic_salary = Column(Float, nullable=True)

    # HR Central — Onboarding Checklist & Code of Conduct (3.1.2)
    onboarding_checklist = Column(String(2000), nullable=True)  # JSON string
    code_of_conduct_form = Column(String(2000), nullable=True)  # JSON string

    # HR Central — Exit Details & Checklists (3.1.3)
    date_of_exit = Column(Date, nullable=True)
    reason_for_leaving = Column(String(1000), nullable=True)
    reporting_manager_at_exit = Column(String(255), nullable=True)
    eligible_for_rehire = Column(String(10), nullable=True)  # Yes | No
    exit_interview_form = Column(String(4000), nullable=True)  # JSON string
    hr_exit_checklist = Column(String(1000), nullable=True)  # JSON string
    admin_exit_checklist = Column(String(1000), nullable=True)  # JSON string
    account_exit_checklist = Column(String(1000), nullable=True)  # JSON string
