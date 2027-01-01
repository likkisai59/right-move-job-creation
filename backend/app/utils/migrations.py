"""
Lightweight auto-migration helper.

The app uses Base.metadata.create_all() on startup, which only creates MISSING
tables — it never alters existing ones. This helper adds newly introduced
columns to existing tables so dev/production databases keep working without a
manual migration step.
"""

from sqlalchemy import text
from sqlalchemy.engine import Engine
import logging

logger = logging.getLogger(__name__)

# table -> { column: DDL fragment (MySQL type + defaults) }
NEW_COLUMNS: dict = {
    "organizations": {
        "complete_address": "VARCHAR(500) NULL",
        "sez": "VARCHAR(10) NULL",
        "invoice_duration": "VARCHAR(20) NULL",
        "lwd": "DATE NULL",
    },
    "tickets": {
        "comments": "TEXT NULL",
    },
    "attendance": {
        "punch_in_time": "VARCHAR(8) NULL",
        "punch_out_time": "VARCHAR(8) NULL",
        "late_mark": "VARCHAR(10) NULL",
    },
    "employees": {
        "outlook_mail_assigned": "VARCHAR(10) NULL",
        "outlook_mail_id": "VARCHAR(255) NULL",
        "gmail_configured": "VARCHAR(10) NULL",
        "gmail_id": "VARCHAR(255) NULL",
        "sim_card_number": "VARCHAR(50) NULL",
        "monitor_number": "VARCHAR(50) NULL",
        "keyboard_number": "VARCHAR(50) NULL",
        "mouse_number": "VARCHAR(50) NULL",
        "laptop_number": "VARCHAR(50) NULL",
        "added_to_biometric": "VARCHAR(10) NULL",
        "added_to_whatsapp_groups": "VARCHAR(10) NULL",
    },
    "daily_tracker_entries": {
        "entry_date": "DATE NULL",
        "requirements_assigned": "VARCHAR(1000) NULL",
        "created_by": "VARCHAR(255) NULL",
        "updated_at": "DATETIME NULL",
    },
    "inventory_sim_cards": {
        "status": "VARCHAR(30) NOT NULL DEFAULT 'In Store'",
        "status_remarks": "VARCHAR(255) NULL",
    },
    "inventory_systems": {
        "status": "VARCHAR(30) NOT NULL DEFAULT 'In Store'",
        "status_remarks": "VARCHAR(255) NULL",
    },
    "inventory_keyboards": {
        "status": "VARCHAR(30) NOT NULL DEFAULT 'In Store'",
        "status_remarks": "VARCHAR(255) NULL",
    },
    "inventory_mice": {
        "status": "VARCHAR(30) NOT NULL DEFAULT 'In Store'",
        "status_remarks": "VARCHAR(255) NULL",
    },
    "inventory_headphones": {
        "status": "VARCHAR(30) NOT NULL DEFAULT 'In Store'",
        "status_remarks": "VARCHAR(255) NULL",
    },
}

# Tables created by earlier attempts with legacy column names get backfilled
# from the old column into the new one after the column is added.
LEGACY_COLUMN_BACKFILL: dict = {
    "daily_tracker_entries": [
        ("entry_date", "tracker_date"),
        ("requirements_assigned", "requirement"),
    ],
}

# Legacy NOT NULL columns (from earlier attempts) must become nullable so the
# new model (which no longer writes them) can insert rows without failures.
LEGACY_COLUMNS_NULLABLE: dict = {
    "daily_tracker_entries": [
        ("tracker_date", "DATE NULL"),
        ("requirement", "VARCHAR(1000) NULL"),
    ],
}


def ensure_new_columns(engine: Engine):
    """Adds any missing columns defined in NEW_COLUMNS (MySQL-safe)."""
    if engine.dialect.name != "mysql":
        return  # SQLite test DBs are recreated via create_all anyway

    with engine.connect() as conn:
        for table, columns in NEW_COLUMNS.items():
            for column, ddl in columns.items():
                exists = conn.execute(text(
                    "SELECT COUNT(*) FROM information_schema.columns "
                    "WHERE table_schema = DATABASE() AND table_name = :t AND column_name = :c"
                ), {"t": table, "c": column}).scalar()
                if not exists:
                    try:
                        conn.execute(text(f"ALTER TABLE `{table}` ADD COLUMN `{column}` {ddl}"))
                        conn.commit()
                        logger.info(f"[migration] Added column {table}.{column}")
                    except Exception as exc:
                        logger.warning(f"[migration] Could not add {table}.{column}: {exc}")

        # Backfill renamed/legacy columns (e.g. tracker_date -> entry_date)
        for table, pairs in LEGACY_COLUMN_BACKFILL.items():
            for new_col, old_col in pairs:
                both_exist = conn.execute(text(
                    "SELECT COUNT(*) FROM information_schema.columns "
                    "WHERE table_schema = DATABASE() AND table_name = :t "
                    "AND column_name IN (:a, :b)"
                ), {"t": table, "a": new_col, "b": old_col}).scalar()
                if both_exist == 2:
                    try:
                        updated = conn.execute(text(
                            f"UPDATE `{table}` SET `{new_col}` = `{old_col}` "
                            f"WHERE `{new_col}` IS NULL AND `{old_col}` IS NOT NULL"
                        ))
                        conn.commit()
                        if updated.rowcount:
                            logger.info(f"[migration] Backfilled {table}.{new_col} from {old_col} ({updated.rowcount} rows)")
                    except Exception as exc:
                        logger.warning(f"[migration] Backfill failed for {table}.{new_col}: {exc}")

        # Relax legacy NOT NULL constraints so new-model inserts succeed
        for table, cols in LEGACY_COLUMNS_NULLABLE.items():
            for column, ddl in cols:
                info = conn.execute(text(
                    "SELECT is_nullable FROM information_schema.columns "
                    "WHERE table_schema = DATABASE() AND table_name = :t AND column_name = :c"
                ), {"t": table, "c": column}).fetchone()
                if info and info[0] == "NO":
                    try:
                        conn.execute(text(f"ALTER TABLE `{table}` MODIFY `{column}` {ddl}"))
                        conn.commit()
                        logger.info(f"[migration] Made legacy column nullable: {table}.{column}")
                    except Exception as exc:
                        logger.warning(f"[migration] Could not relax {table}.{column}: {exc}")
