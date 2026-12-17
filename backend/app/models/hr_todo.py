from sqlalchemy import Column, Integer, String, Date, DateTime, func
from app.core.database import Base


class HRTodoTask(Base):
    """
    Stores HR monthly To-Do / Pending Tasks.
    Table name: hr_todo_tasks
    """
    __tablename__ = "hr_todo_tasks"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    due_date = Column(Date, nullable=False, index=True)
    task = Column(String(500), nullable=False)
    owner = Column(String(255), nullable=False)
    status = Column(String(50), nullable=False, default="Pending")  # Pending | In Progress | Completed | Overdue
    comments = Column(String(1000), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
