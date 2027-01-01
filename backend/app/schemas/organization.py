from datetime import datetime, date
from pydantic import BaseModel, Field, field_validator, model_validator
from typing import Optional
import re


GST_REGEX = r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$"


def _strip_or_none(v):
    return v.strip() if isinstance(v, str) else v


def _empty_to_none(v):
    if v is None or (isinstance(v, str) and not v.strip()):
        return None
    return v


def _validate_gst_format(v):
    if v and str(v).strip():
        val = str(v).strip()
        if not re.match(GST_REGEX, val):
            raise ValueError("Invalid GST Number format (e.g. 36ABCDE1234F1Z5)")
    return v


def _validate_contact_number(v):
    if v and str(v).strip():
        val = str(v).strip()
        if not re.match(r"^\d{10}$", val):
            raise ValueError("Contact number must be exactly 10 digits")
        return val
    return v or None


def _validate_poc_phone(v):
    if v and str(v).strip():
        val = str(v).strip()
        phones = [p.strip() for p in val.split(',') if p.strip()]
        for phone in phones:
            if not re.match(r"^\d{10}$", phone):
                raise ValueError("POC contact number must be exactly 10 digits")
        return ', '.join(phones)
    return v or None


def _validate_org_email(v):
    if v and str(v).strip():
        val = str(v).strip()
        from app.utils.email_validator import validate_and_normalize_email
        normalized_emails = []
        for email in val.split(','):
            email = email.strip()
            if email:
                normalized_emails.append(validate_and_normalize_email(email))
        return ', '.join(normalized_emails)
    return v


def _validate_sez(v):
    if v is None or (isinstance(v, str) and not v.strip()):
        return None
    val = str(v).strip().capitalize()
    if val not in {"Yes", "No"}:
        raise ValueError("SEZ must be Yes or No")
    return val


def _validate_invoice_duration(v):
    if v is None or (isinstance(v, str) and not v.strip()):
        return None
    val = str(v).strip()
    if not re.match(r"^\d{1,4}$", val):
        raise ValueError("Invoice duration must be a number of days (e.g. 30, 60, 90)")
    return val


def _validate_rate_percentage(v):
    """Rate card captures rate as a PERCENTAGE (0-100), not an amount."""
    if v is None or (isinstance(v, str) and not v.strip()):
        raise ValueError("Rate (percentage) is mandatory")
    val = str(v).strip()
    for part in [p.strip() for p in val.split(',') if p.strip()]:
        try:
            num = float(part)
        except ValueError:
            raise ValueError("Rate must be a percentage number between 0 and 100")
        if num <= 0 or num > 100:
            raise ValueError("Rate must be a percentage between 0 and 100")
    return val


def _validate_gst_rules(self):
    """
    - At least one GST field (GST number / CGST / SGST / IGST) must be filled.
    - GST number starting with Maharashtra state code 27 -> CGST + SGST apply (IGST not allowed).
    - Any other state code -> IGST applies (CGST/SGST not allowed).
    """
    has_gst_number = bool(self.gst_number and str(self.gst_number).strip())
    has_cgst = self.cgst is not None and float(self.cgst) > 0
    has_sgst = self.sgst is not None and float(self.sgst) > 0
    has_igst = self.igst is not None and float(self.igst) > 0

    if not (has_gst_number or has_cgst or has_sgst or has_igst):
        raise ValueError("At least one GST field (GST Number, CGST, SGST or IGST) must be completed")

    if has_gst_number:
        state_code = str(self.gst_number).strip()[:2]
        if state_code == "27":
            if has_igst:
                raise ValueError("GST number starts with Maharashtra state code 27 — only CGST and SGST are applicable (IGST must be empty)")
            if not (has_cgst and has_sgst):
                raise ValueError("GST number starts with Maharashtra state code 27 — CGST and SGST are mandatory")
        else:
            if has_cgst or has_sgst:
                raise ValueError("GST number belongs to a state other than Maharashtra — only IGST is applicable (CGST and SGST must be empty)")
            if not has_igst:
                raise ValueError("IGST is mandatory for GST numbers registered outside Maharashtra")
    return self


class OrganizationCreate(BaseModel):
    organization_name: str = Field(..., min_length=1)
    status: str = Field(..., min_length=1)
    contract_signed_date: date
    contract_end_date: date
    lwd: Optional[date] = None
    contract_document_url: Optional[str] = None
    contact_number: str = Field(..., min_length=1)
    country_code: Optional[str] = Field(None)
    band: str = Field(..., min_length=1)
    rate: str = Field(..., min_length=1)
    poc_name: str = Field(..., min_length=1)
    poc_country_code: Optional[str] = Field(None)
    poc_contact: str = Field(..., min_length=1)
    poc_email_id: str = Field(..., min_length=1)
    location: str = Field(..., min_length=1)
    complete_address: str = Field(..., min_length=1)  # reflected in invoice
    gst_number: Optional[str] = None
    sez: Optional[str] = None  # Yes | No
    cgst: Optional[float] = None
    sgst: Optional[float] = None
    igst: Optional[float] = None
    invoice_duration: Optional[str] = None  # optional; e.g. 30 / 60 / 90 days

    @field_validator("organization_name", mode="before")
    @classmethod
    def strip_name(cls, v: str) -> str:
        if isinstance(v, str):
            return v.strip()
        return v

    @field_validator("contract_signed_date")
    @classmethod
    def validate_signed_date(cls, v: date) -> date:
        if v < date.today():
            raise ValueError("Contract signed date must be today or a future date")
        return v

    @field_validator("contract_end_date")
    @classmethod
    def validate_end_date(cls, v: date) -> date:
        if v <= date.today():
            raise ValueError("Contract end date must be tomorrow or a future date")
        return v

    @field_validator("lwd", mode="before")
    @classmethod
    def normalize_create_lwd(cls, v):
        return _empty_to_none(v)

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        allowed = {'active', 'inactive'}
        if v not in allowed:
            raise ValueError(f"Invalid status. Allowed: {', '.join(allowed)}")
        return v

    @field_validator("contact_number", mode="before")
    @classmethod
    def validate_contact(cls, v):
        return _validate_contact_number(v)

    @field_validator("poc_contact", mode="before")
    @classmethod
    def validate_poc_phone(cls, v):
        return _validate_poc_phone(v)

    @field_validator("poc_email_id", mode="before")
    @classmethod
    def validate_org_email(cls, v):
        return _validate_org_email(v)

    @field_validator("gst_number", mode="before")
    @classmethod
    def validate_gst_format(cls, v):
        return _validate_gst_format(v)

    @field_validator("sez", mode="before")
    @classmethod
    def validate_sez(cls, v):
        return _validate_sez(v)

    @field_validator("invoice_duration", mode="before")
    @classmethod
    def validate_invoice_duration(cls, v):
        return _validate_invoice_duration(v)

    @field_validator("rate", mode="before")
    @classmethod
    def validate_rate(cls, v):
        return _validate_rate_percentage(v)

    @model_validator(mode='after')
    def validate_dates(self) -> 'OrganizationCreate':
        if self.contract_signed_date and self.contract_end_date:
            if self.contract_end_date <= self.contract_signed_date:
                raise ValueError("Contract end date must be after signed date")
        return self

    @model_validator(mode='after')
    def validate_gst_rules(self) -> 'OrganizationCreate':
        return _validate_gst_rules(self)


class OrganizationUpdate(BaseModel):
    organization_name: Optional[str] = None
    status: Optional[str] = None
    contract_signed_date: date
    contract_end_date: date
    lwd: Optional[date] = None
    contract_document_url: Optional[str] = None
    contact_number: Optional[str] = None
    country_code: Optional[str] = Field(None)
    band: Optional[str] = None
    rate: Optional[str] = None
    poc_name: Optional[str] = None
    poc_country_code: Optional[str] = Field(None)
    poc_contact: Optional[str] = None
    poc_email_id: Optional[str] = None
    location: Optional[str] = None
    complete_address: Optional[str] = None
    gst_number: Optional[str] = None
    sez: Optional[str] = None
    cgst: Optional[float] = None
    sgst: Optional[float] = None
    igst: Optional[float] = None
    invoice_duration: Optional[str] = None

    @field_validator("contract_signed_date")
    @classmethod
    def validate_signed_date(cls, v: date) -> date:
        # Allow existing historical signed dates when editing an organisation.
        return v

    @field_validator("contract_end_date")
    @classmethod
    def validate_end_date(cls, v: date) -> date:
        # Allow existing historical end dates when editing; end > signed is enforced in validate_dates.
        return v

    @field_validator("lwd", mode="before")
    @classmethod
    def normalize_update_lwd(cls, v):
        return _empty_to_none(v)

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            allowed = {'active', 'inactive'}
            if v not in allowed:
                raise ValueError(f"Invalid status. Allowed: {', '.join(allowed)}")
        return v

    @field_validator("contact_number", mode="before")
    @classmethod
    def validate_contact(cls, v):
        return _validate_contact_number(v)

    @field_validator("poc_contact", mode="before")
    @classmethod
    def validate_poc_phone(cls, v):
        return _validate_poc_phone(v)

    @field_validator("poc_email_id", mode="before")
    @classmethod
    def validate_org_email(cls, v):
        return _validate_org_email(v)

    @field_validator("gst_number", mode="before")
    @classmethod
    def validate_gst_format(cls, v):
        return _validate_gst_format(v)

    @field_validator("sez", mode="before")
    @classmethod
    def validate_sez(cls, v):
        return _validate_sez(v)

    @field_validator("invoice_duration", mode="before")
    @classmethod
    def validate_invoice_duration(cls, v):
        return _validate_invoice_duration(v)

    @field_validator("rate", mode="before")
    @classmethod
    def validate_rate(cls, v):
        if v is None or (isinstance(v, str) and not v.strip()):
            return v
        return _validate_rate_percentage(v)

    @model_validator(mode='after')
    def validate_dates(self) -> 'OrganizationUpdate':
        if self.contract_signed_date and self.contract_end_date:
            if self.contract_end_date <= self.contract_signed_date:
                raise ValueError("Contract end date must be after signed date")
        return self

    @model_validator(mode='after')
    def validate_gst_rules(self) -> 'OrganizationUpdate':
        provided_fields = self.model_fields_set
        gst_fields = {"gst_number", "cgst", "sgst", "igst"}
        # Only enforce the GST rules when this request touches GST data
        if gst_fields & provided_fields:
            _validate_gst_rules(self)
        return self


class OrganizationResponse(BaseModel):
    id: int
    organization_id: Optional[str] = None
    organization_name: Optional[str] = None
    status: Optional[str] = None
    contract_signed_date: Optional[date] = None
    contract_end_date: Optional[date] = None
    lwd: Optional[date] = None
    contract_document_url: Optional[str] = None
    contact_number: Optional[str] = None
    country_code: Optional[str] = None
    is_active: Optional[int] = None
    band: Optional[str] = None
    rate: Optional[str] = None
    poc_name: Optional[str] = None
    poc_country_code: Optional[str] = None
    poc_contact: Optional[str] = None
    poc_email_id: Optional[str] = None
    location: Optional[str] = None
    complete_address: Optional[str] = None
    gst_number: Optional[str] = None
    sez: Optional[str] = None
    cgst: Optional[float] = None
    sgst: Optional[float] = None
    igst: Optional[float] = None
    invoice_duration: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = {
        "from_attributes": True
    }
