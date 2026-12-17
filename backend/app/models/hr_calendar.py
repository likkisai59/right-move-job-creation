from sqlalchemy import Column, Integer, String, Date, DateTime, func
from app.core.database import Base


class HRCalendarEvent(Base):
    """
    Stores HR-managed calendar entries: Festivals, Events, Fixed Leaves, and Optional Leaves.
    Table name: hr_calendar_events
    """
    __tablename__ = "hr_calendar_events"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    title = Column(String(255), nullable=False)
    event_date = Column(Date, nullable=False, index=True)
    event_type = Column(String(50), nullable=False)  # festival | event | fixed_leave | optional_leave
    description = Column(String(500), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
