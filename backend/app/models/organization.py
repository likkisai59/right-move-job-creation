from sqlalchemy import Column, Integer, String, DateTime, Enum as SAEnum, func, Date, Float
from app.core.database import Base


class Organization(Base):
    __tablename__ = "organizations"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    organization_id = Column(String(20), unique=True, nullable=True, index=True)
    organization_name = Column(String(255), unique=True, nullable=False, index=True)

    status = Column(
        SAEnum('active', 'inactive', name="org_status_enum"),
        nullable=False,
    )

    contract_signed_date = Column(Date, nullable=True)
    contract_end_date = Column(Date, nullable=True)
    lwd = Column(Date, nullable=True)  # Organisation Last Working Day (separate from contract_end_date)
    contract_document_url = Column(String(500), nullable=True)
    contact_number = Column(String(20), nullable=True)
    country_code = Column(String(10), nullable=True)
    is_active = Column(Integer, nullable=False, default=1) # Using Integer (0/1) for boolean for better compatibility or just Boolean
    band = Column(String(255), nullable=True)
    rate = Column(String(255), nullable=True)
    location = Column(String(255), nullable=True)
    complete_address = Column(String(500), nullable=True)  # reflected in invoice
    gst_number = Column(String(50), nullable=True)
    sez = Column(String(10), nullable=True)  # Yes | No (SEZ option under GST section)
    cgst = Column(Float, nullable=True, default=0.0)
    sgst = Column(Float, nullable=True, default=0.0)
    igst = Column(Float, nullable=True, default=0.0)
    invoice_duration = Column(String(20), nullable=True)  # 30 | 60 | 90 | custom days

    poc_name = Column(String(1000), nullable=True)
    poc_country_code = Column(String(255), nullable=True)
    poc_contact = Column(String(500), nullable=True)
    poc_email_id = Column(String(1000), nullable=True)

    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())
