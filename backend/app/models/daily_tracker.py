from sqlalchemy import Column, Integer, String, Date, DateTime, Text, func
from app.core.database import Base


class DailyTrackerEntry(Base):
    """
    Admin Central Daily Tracker / Assigned Tasks to Recruiters (4.11).
    Requirements assigned to each employee per day with expectations.
    Editable by Admin; NOT restricted to BU-specific access.
    Table name: daily_tracker_entries
    """
    __tablename__ = "daily_tracker_entries"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    entry_date = Column(Date, nullable=False, index=True)
    employee_id = Column(String(50), nullable=False, index=True)     # RM code
    employee_name = Column(String(255), nullable=False)
    business_unit = Column(String(100), nullable=True)
    requirements_assigned = Column(String(1000), nullable=True)      # requirement / job codes or description
    expectations = Column(Text, nullable=True)
    created_by = Column(String(255), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
