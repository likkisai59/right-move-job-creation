from sqlalchemy import Column, Integer, String, Date, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base

class Attendance(Base):
    """
    Model for tracking daily attendance of employees.
    Punch-in/punch-out and late-mark fields are populated by the biometric system.
    """
    __tablename__ = "attendance"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=False)
    attendance_date = Column(Date, nullable=False)
    first_half_status = Column(String(10), nullable=False)  # P, LOA, H, L
    second_half_status = Column(String(10), nullable=False) # P, LOA, H, L
    work_mode = Column(String(20), nullable=False) # WFH, Office, Hybrid

    # Biometric-generated details (doc 5.2) — populated via biometric sync
    punch_in_time = Column(String(8), nullable=True)   # e.g. "09:12"
    punch_out_time = Column(String(8), nullable=True)  # e.g. "18:35"
    late_mark = Column(String(10), nullable=True)      # Yes | No

    # Relationship back to employee
    employee = relationship("Employee", back_populates="attendance_records")
