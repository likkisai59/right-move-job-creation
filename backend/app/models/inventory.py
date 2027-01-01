from sqlalchemy import Column, Integer, String, Float, Date, DateTime, func
from app.core.database import Base


class InventorySIMCard(Base):
    """
    SIM Card inventory (Admin Central 4.4).
    Unassigned cards keep current_user as NULL -> frontend shows "In Store".
    Table name: inventory_sim_cards
    """
    __tablename__ = "inventory_sim_cards"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    sim_number = Column(String(50), unique=True, nullable=False, index=True)
    operator = Column(String(50), nullable=False, default="Airtel")  # Airtel | Jio | Other
    current_user_id = Column(String(50), nullable=True, index=True)   # Employee ID, NULL = In Store
    current_user_name = Column(String(255), nullable=True)
    bu = Column(String(100), nullable=True)
    previous_user_1 = Column(String(255), nullable=True)
    previous_user_2 = Column(String(255), nullable=True)
    previous_user_3 = Column(String(255), nullable=True)
    monthly_charges = Column(Float, nullable=True)  # entered manually
    status = Column(String(30), nullable=False, default="In Store", server_default="In Store")  # In Store | Assigned | Under Repair | Discarded
    status_remarks = Column(String(255), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class InventorySystem(Base):
    """
    System / Laptop inventory (Admin Central 4.5).
    Table name: inventory_systems
    """
    __tablename__ = "inventory_systems"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    rm_code = Column(String(50), unique=True, nullable=False, index=True)
    system_type = Column(String(20), nullable=False, default="PC")  # PC | Laptop
    brand = Column(String(100), nullable=True)
    current_user_id = Column(String(50), nullable=True, index=True)
    current_user_name = Column(String(255), nullable=True)
    previous_user_name = Column(String(255), nullable=True)
    status = Column(String(30), nullable=False, default="In Store", server_default="In Store")  # In Store | Assigned | Under Repair | Discarded
    status_remarks = Column(String(255), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class InventoryKeyboard(Base):
    """
    Keyboard inventory (Admin Central 4.6).
    Table name: inventory_keyboards
    """
    __tablename__ = "inventory_keyboards"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    rm_code = Column(String(50), unique=True, nullable=False, index=True)
    current_user_id = Column(String(50), nullable=True, index=True)
    current_user_name = Column(String(255), nullable=True)
    previous_user_name = Column(String(255), nullable=True)
    status = Column(String(30), nullable=False, default="In Store", server_default="In Store")  # In Store | Assigned | Under Repair | Discarded
    status_remarks = Column(String(255), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class InventoryMouse(Base):
    """
    Mouse inventory (Admin Central 4.7).
    Table name: inventory_mice
    """
    __tablename__ = "inventory_mice"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    rm_code = Column(String(50), unique=True, nullable=False, index=True)
    current_user_id = Column(String(50), nullable=True, index=True)
    current_user_name = Column(String(255), nullable=True)
    previous_user_name = Column(String(255), nullable=True)
    status = Column(String(30), nullable=False, default="In Store", server_default="In Store")  # In Store | Assigned | Under Repair | Discarded
    status_remarks = Column(String(255), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class InventoryHeadphone(Base):
    """
    Headphone inventory (Admin Central 4.8).
    Table name: inventory_headphones
    """
    __tablename__ = "inventory_headphones"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    rm_code = Column(String(50), unique=True, nullable=False, index=True)
    brand = Column(String(100), nullable=True)
    location = Column(String(255), nullable=True)
    invoice_date = Column(Date, nullable=True)
    status = Column(String(30), nullable=False, default="In Store", server_default="In Store")  # In Store | Under Repair | Discarded
    status_remarks = Column(String(255), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
