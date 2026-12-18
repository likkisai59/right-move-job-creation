from sqlalchemy import Column, Integer, String, Date, DateTime, func
from app.core.database import Base


class AdminTodoTask(Base):
    """
    Admin Central To Do List / Pending Tasks (4.10).
    Month-wise list; statuses: Pending | In Process | Completed.
    Table name: admin_todo_tasks
    """
    __tablename__ = "admin_todo_tasks"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    due_date = Column(Date, nullable=False, index=True)
    task = Column(String(500), nullable=False)
    owner = Column(String(255), nullable=False)
    status = Column(String(50), nullable=False, default="Pending")  # Pending | In Process | Completed
    comments = Column(String(1000), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
