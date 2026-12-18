"""
Admin Central module tests — Inventory (4.3–4.8), Tickets (4.9),
Admin To-Do (4.10), Daily Tracker (4.11), Admin Details (4.1), Exit Checklist (4.2).
"""
import json
from datetime import date, timedelta

import pytest

from app.models.employee import Employee
from app.models.notification import Notification
from app.models.inventory import InventorySIMCard, InventorySystem, InventoryKeyboard, InventoryMouse, InventoryHeadphone


# ── 4.4 SIM CARD INVENTORY ────────────────────────────────────

def test_sim_card_add_duplicate_and_list(client, db_session):
    res = client.post("/api/inventory/sim-cards", json={"sim_number": "9876543210", "operator": "Airtel", "monthly_charges": 299})
    assert res.status_code == 201
    assert res.json()["data"]["current_user"] == "In Store"

    # Duplicate prevention
    dup = client.post("/api/inventory/sim-cards", json={"sim_number": "9876543210", "operator": "Jio"})
    assert dup.status_code == 400

    # Newest first
    client.post("/api/inventory/sim-cards", json={"sim_number": "9876543211", "operator": "Jio"})
    listed = client.get("/api/inventory/sim-cards").json()["data"]
    assert listed[0]["sim_number"] == "9876543211"

    # Filters
    by_op = client.get("/api/inventory/sim-cards?operator=Airtel").json()["data"]
    assert all(s["operator"] == "Airtel" for s in by_op)


def test_sim_card_assign_return_flow(client, db_session):
    client.post("/api/inventory/sim-cards", json={"sim_number": "9000000001", "operator": "Airtel"})
    sim_id = client.get("/api/inventory/sim-cards").json()["data"][0]["id"]

    res = client.post(f"/api/inventory/sim-cards/{sim_id}/assign", json={"employee_id": "RM0011"})
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["current_user"] == "Sunmeet Singh"
    assert data["bu"] == "IT"  # inherited from employee's BU

    # in_store filter excludes it
    in_store = client.get("/api/inventory/sim-cards?in_store=true").json()["data"]
    assert all(s["id"] != sim_id for s in in_store)

    # Return -> In Store + previous user 1 recorded
    ret = client.post(f"/api/inventory/sim-cards/{sim_id}/return")
    assert ret.status_code == 200
    rdata = ret.json()["data"]
    assert rdata["current_user"] == "In Store"
    assert rdata["previous_user_1"] == "Sunmeet Singh"


# ── 4.5–4.7 SYSTEMS / KEYBOARDS / MICE ───────────────────────

def test_system_inventory_crud_and_filters(client, db_session):
    client.post("/api/inventory/systems", json={"rm_code": "SYS001", "system_type": "PC", "brand": "Dell"})
    client.post("/api/inventory/systems", json={"rm_code": "SYS002", "system_type": "Laptop", "brand": "HP"})

    dup = client.post("/api/inventory/systems", json={"rm_code": "SYS001", "system_type": "PC", "brand": "Dell"})
    assert dup.status_code == 400

    laptops = client.get("/api/inventory/systems?system_type=Laptop").json()["data"]
    assert all(s["system_type"] == "Laptop" for s in laptops)
    dell = client.get("/api/inventory/systems?brand=Dell").json()["data"]
    assert len(dell) == 1

    sys_id = client.get("/api/inventory/systems").json()["data"][0]["id"]
    assign = client.post(f"/api/inventory/systems/{sys_id}/assign", json={"employee_id": "RM0013"})
    assert assign.status_code == 200
    assert assign.json()["data"]["current_user"] == "Saurabh Jadge"

    ret = client.post(f"/api/inventory/systems/{sys_id}/return")
    assert ret.json()["data"]["previous_user"] == "Saurabh Jadge"
    assert ret.json()["data"]["current_user"] == "In Store"


def test_keyboard_mouse_inventory(client, db_session):
    res = client.post("/api/inventory/keyboards", json={"rm_code": "KB001"})
    assert res.status_code == 201
    dup = client.post("/api/inventory/keyboards", json={"rm_code": "KB001"})
    assert dup.status_code == 400

    res = client.post("/api/inventory/mice", json={"rm_code": "MS001"})
    assert res.status_code == 201
    dup = client.post("/api/inventory/mice", json={"rm_code": "MS001"})
    assert dup.status_code == 400

    kb_id = client.get("/api/inventory/keyboards").json()["data"][0]["id"]
    assign = client.post(f"/api/inventory/keyboards/{kb_id}/assign", json={"employee_id": "RM0011"})
    assert assign.json()["data"]["current_user"] == "Sunmeet Singh"


def test_headphone_inventory(client, db_session):
    res = client.post("/api/inventory/headphones", json={"rm_code": "HP001", "brand": "Boat", "location": "Hyderabad Office", "invoice_date": "2027-01-10"})
    assert res.status_code == 201
    dup = client.post("/api/inventory/headphones", json={"rm_code": "HP001", "brand": "Boat"})
    assert dup.status_code == 400

    listed = client.get("/api/inventory/headphones?location=Hyderabad Office").json()["data"]
    assert len(listed) == 1
    assert listed[0]["invoice_date"] == "2027-01-10"

    item_id = listed[0]["id"]
    edit = client.put(f"/api/inventory/headphones/{item_id}", json={"rm_code": "HP001", "brand": "Boat", "location": "Bangalore Office", "invoice_date": "2027-01-10"})
    assert edit.status_code == 200
    assert edit.json()["data"]["location"] == "Bangalore Office"


# ── 4.9 TICKETS ───────────────────────────────────────────────

def test_ticket_raise_notifies_and_status_flow(client, db_session):
    res = client.post("/api/tickets/?emp_id=RM0013", json={"description": "Laptop not booting", "assigned_to": "RM0011"})
    assert res.status_code == 200
    ticket_id = res.json()["id"]

    # Bell notification created for the assignee (Sunmeet Singh)
    notifs = db_session.query(Notification).filter(Notification.employee_name == "Sunmeet Singh").all()
    assert any("ticket" in n.message.lower() for n in notifs)

    # Admin marks In Progress with a comment
    prog = client.put(f"/api/tickets/{ticket_id}/status?emp_id=RM0011", json={"status": "IN_PROGRESS", "comment": "Diagnosing the issue"})
    assert prog.status_code == 200
    assert prog.json()["status"] == "IN_PROGRESS"
    assert "Diagnosing" in prog.json()["comments"]

    # Invalid status rejected
    bad = client.put(f"/api/tickets/{ticket_id}/status?emp_id=RM0011", json={"status": "WHATEVER"})
    assert bad.status_code == 400

    # Complete -> raiser notified
    done = client.put(f"/api/tickets/{ticket_id}/status?emp_id=RM0011", json={"status": "COMPLETED", "comment": "Fixed RAM"})
    assert done.status_code == 200
    assert done.json()["status"] == "COMPLETED"
    assert done.json()["resolved_by"] == "RM0011"

    raiser_notifs = db_session.query(Notification).filter(Notification.employee_name == "Saurabh Jadge").all()
    assert any("solved" in n.message.lower() for n in raiser_notifs)

    # scope=all lists every ticket for admin roles
    all_tickets = client.get("/api/tickets/?role=admin_admin&emp_id=RM0011&scope=all")
    assert all_tickets.status_code == 200


# ── 4.10 ADMIN TO-DO ──────────────────────────────────────────

def test_admin_todo_crud(client, db_session):
    res = client.post("/api/admin-todos", json={"due_date": "2027-01-15", "task": "Renew AMC", "owner": "Admin Team", "status": "Pending", "comments": ""})
    assert res.status_code == 201
    task_id = res.json()["data"]["id"]

    listed = client.get("/api/admin-todos?year=2027&month=1").json()["data"]
    assert len(listed) == 1

    upd = client.put(f"/api/admin-todos/{task_id}", json={"due_date": "2027-01-15", "task": "Renew AMC", "owner": "Admin Team", "status": "In Process", "comments": "Vendor quoted"})
    assert upd.status_code == 200
    assert upd.json()["data"]["status"] == "In Process"

    bad_status = client.put(f"/api/admin-todos/{task_id}", json={"due_date": "2027-01-15", "task": "x", "owner": "y", "status": "Overdue"})
    assert bad_status.status_code == 422

    dele = client.delete(f"/api/admin-todos/{task_id}")
    assert dele.status_code == 200


# ── 4.11 DAILY TRACKER ────────────────────────────────────────

def test_daily_tracker_flow(client, db_session):
    today = date.today().isoformat()
    res = client.post("/api/daily-tracker", json={"entry_date": today, "employee_id": "RM0013", "requirements_assigned": "JOB0001, JOB0002", "expectations": "5 profiles per day"})
    assert res.status_code == 201
    data = res.json()["data"]
    assert data["employee_name"] == "Saurabh Jadge"
    assert data["business_unit"] == "HR"

    # Same employee + same day -> updates, not duplicates
    res2 = client.post("/api/daily-tracker", json={"entry_date": today, "employee_id": "RM0013", "requirements_assigned": "JOB0003", "expectations": "6 profiles"})
    assert res2.status_code == 200

    day_entries = client.get("/api/daily-tracker?range_type=day").json()["data"]
    assert len(day_entries) == 1

    week_entries = client.get("/api/daily-tracker?range_type=week").json()["data"]
    assert len(week_entries) == 1

    month_entries = client.get("/api/daily-tracker?range_type=month").json()["data"]
    assert len(month_entries) == 1

    employees = client.get("/api/daily-tracker/employees").json()["data"]
    assert any(e["employee_id"] == "RM0011" for e in employees)


# ── 4.1 ADMIN DETAILS ─────────────────────────────────────────

def _seed_employee(db_session, **kw):
    emp = Employee(
        employee_id="RM0099",
        first_name="Test",
        last_name="Recruiter",
        designation="Executive",
        system_role="user",
        status="Active",
        profile_status="In Progress",
        completion_percentage=50,
        profile_status_hr="Completed",
        completion_percentage_hr=100,
        profile_status_admin="Draft",
        completion_percentage_admin=0,
        assigned_business_unit="IT",
        employee_password="x",
        **kw
    )
    db_session.add(emp)
    db_session.commit()
    db_session.refresh(emp)
    return emp


def test_admin_details_no_keeps_profile_in_process(client, db_session):
    emp = _seed_employee(db_session)

    payload = {
        "outlook_mail_assigned": "Yes", "outlook_mail_id": "test@rightmove.com",
        "sim_card_assigned": "Yes", "sim_card_number": "9000000001",
        "gmail_configured": "No", "gmail_id": "",
        "whatsapp_business_configured": "Yes", "system_assigned": "Yes",
        "monitor_number": "MON12", "keyboard_number": "KB001",
        "mouse_number": "MS001", "laptop_number": "SYS001",
        "google_sheet_configured": "Yes", "linkedin_configured": "NA",
        "added_to_biometric": "Yes", "added_to_whatsapp_groups": "Yes",
        "insurance_policy_admitted": "NA", "id_card_admitted": "Yes",
    }
    res = client.put(f"/api/employees/{emp.id}/admin-details", json=payload)
    assert res.status_code == 200
    # One field marked "No" -> profile remains In Process
    assert res.json()["data"]["profile_status_admin"] == "In Progress"

    payload["gmail_configured"] = "Yes"
    payload["gmail_id"] = "test@gmail.com"
    res2 = client.put(f"/api/employees/{emp.id}/admin-details", json=payload)
    assert res2.status_code == 200
    assert res2.json()["data"]["profile_status_admin"] == "Completed"

    # HR/admin details readable
    got = client.get(f"/api/employees/{emp.id}/admin-details")
    assert got.status_code == 200
    assert got.json()["data"]["outlook_mail_id"] == "test@rightmove.com"


# ── 4.2 ADMIN EXIT CHECKLIST + ASSET RETURNS ─────────────────

def test_admin_exit_checklist_releases_assets(client, db_session):
    emp = _seed_employee(
        db_session,
        sim_card_number="9000000099",
        laptop_number="SYS099",
        keyboard_number="KB099",
        mouse_number="MS099",
    )
    db_session.add_all([
        InventorySIMCard(sim_number="9000000099", operator="Jio", current_user_id=emp.employee_id, current_user_name="Test Recruiter"),
        InventorySystem(rm_code="SYS099", system_type="Laptop", brand="Dell", current_user_id=emp.employee_id, current_user_name="Test Recruiter"),
        InventoryKeyboard(rm_code="KB099", current_user_id=emp.employee_id, current_user_name="Test Recruiter"),
        InventoryMouse(rm_code="MS099", current_user_id=emp.employee_id, current_user_name="Test Recruiter"),
    ])
    db_session.commit()

    checklist = {
        "sim_card_collected": "Yes",
        "whatsapp_backup": "Yes",
        "gmail_removed_from_phone": "Yes",
        "pc_laptop_collected": "Yes",
        "gmail_password_changed": "NA",
        "linkedin_password_changed": "NA",
        "removed_from_whatsapp_groups": "Yes",
        "id_card_collected": "Yes",
        "outlook_backup_taken": "NA",
        "outlook_mail_deleted": "NA",
        "removed_from_insurance": "Yes",
        "removed_from_biometric": "Yes",
    }
    res = client.put(f"/api/employees/{emp.id}/admin-exit-checklist", json={"checklist": checklist, "return_assets": True})
    assert res.status_code == 200
    released = res.json()["data"]["released_assets"]
    assert len(released) == 4

    # All assets back In Store with previous-user history
    sim = db_session.query(InventorySIMCard).filter(InventorySIMCard.sim_number == "9000000099").first()
    assert sim.current_user_id is None
    assert sim.previous_user_1 == "Test Recruiter"
    sysr = db_session.query(InventorySystem).filter(InventorySystem.rm_code == "SYS099").first()
    assert sysr.current_user_id is None
    assert sysr.previous_user_name == "Test Recruiter"

    # Checklist persisted
    db_session.refresh(emp)
    assert json.loads(emp.admin_exit_checklist)["removed_from_biometric"] == "Yes"


# ── 4.1 HR EVENT → ADMIN NOTIFICATIONS ───────────────────────

def test_employee_inactivation_notifies_admins(client, db_session):
    emp = _seed_employee(db_session)
    db_session.query(Notification).delete()
    db_session.commit()

    res = client.post(f"/api/employees/{emp.id}/inactivate", json={})
    assert res.status_code == 200

    notifs = db_session.query(Notification).filter(Notification.message.like("%exited%")).all()
    assert any("Test Recruiter" in n.message for n in notifs)


# ── 3.1 ORGANISATION INACTIVE → ACCOUNTS NOTIFICATION ────────

def test_org_inactive_notifies_accounts(client, db_session):
    payload = {
        "organization_name": "Inactive Test Corp",
        "status": "active",
        "contract_signed_date": "2027-06-01",
        "contract_end_date": "2028-06-01",
        "contact_number": "9999999999",
        "band": "L1",
        "rate": "10",
        "poc_name": "Jane Roe",
        "poc_contact": "8888888888",
        "poc_email_id": "jane@test.com",
        "location": "Mumbai",
        "complete_address": "456 Test Rd, Mumbai",
        "gst_number": "27AAAAA1111A1Z1",
        "cgst": 9.0,
        "sgst": 9.0,
    }
    res = client.post("/api/organizations", json=payload)
    assert res.status_code == 201
    org_id = res.json()["data"]["id"]

    db_session.query(Notification).delete()
    db_session.commit()

    up = client.put(f"/api/organizations/{org_id}", json={
        "status": "inactive",
        "contract_signed_date": "2027-06-01",
        "contract_end_date": "2028-06-01",
    })
    assert up.status_code == 200

    from app.models.employee import Employee as EmpModel
    accounts_users = db_session.query(EmpModel).filter(EmpModel.system_role == "account_user").all()
    if accounts_users:
        notifs = db_session.query(Notification).filter(Notification.message.like("%Inactive%")).all()
        assert len(notifs) > 0
