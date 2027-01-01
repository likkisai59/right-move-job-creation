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
        blood_group="O+",
        gender="Male",
        contact_number="9000000099",
        email="test.recruiter@rightmove.com",
        date_of_birth=date(1995, 1, 1),
        emergency_contact_number="9000000098",
        aadhar_number="111122223333",
        aadhar_url="https://example.com/aadhar.pdf",
        pan_number="ABCDE1234H",
        pan_url="https://example.com/pan.pdf",
        photo_url="https://example.com/photo.jpg",
        medical_condition="None",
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

    notifs = db_session.query(Notification).filter(Notification.message.like("%inactivated%")).all()
    assert any("Test Recruiter" in n.message for n in notifs)


# ── 3.1 ORGANISATION INACTIVE + LWD → ACCOUNTS NOTIFICATION ──

def _ensure_accounts_user(db_session):
    existing = db_session.query(Employee).filter(
        Employee.system_role == "account_user",
        Employee.status == "Active",
    ).first()
    if existing:
        return existing
    acct = Employee(
        employee_id="RM0098",
        first_name="Accounts",
        last_name="Tester",
        blood_group="A+",
        gender="Female",
        contact_number="9000000097",
        email="accounts.tester@rightmove.com",
        date_of_birth=date(1994, 1, 1),
        emergency_contact_number="9000000096",
        aadhar_number="444455556666",
        aadhar_url="https://example.com/acct-aadhar.pdf",
        pan_number="ABCDE1234J",
        pan_url="https://example.com/acct-pan.pdf",
        photo_url="https://example.com/acct-photo.jpg",
        medical_condition="None",
        designation="Accounts Executive",
        system_role="account_user",
        status="Active",
        assigned_business_unit="Accounts",
        employee_password="x",
    )
    db_session.add(acct)
    db_session.commit()
    db_session.refresh(acct)
    return acct


def _base_org_payload(name: str, status: str = "active", lwd=None):
    data = {
        "organization_name": name,
        "status": status,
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
    if lwd is not None:
        data["lwd"] = lwd
    return data


def test_org_inactive_lwd_scenarios_a_to_e(client, db_session):
    _ensure_accounts_user(db_session)
    db_session.query(Notification).delete()
    db_session.commit()

    # Scenario A: Active + LWD empty -> no notification
    res = client.post("/api/organizations", json=_base_org_payload("Scenario A Corp", status="active"))
    assert res.status_code == 201
    created = res.json()["data"]
    org_id = created["id"]
    org_code = created["organization_id"]
    assert created["lwd"] is None
    assert db_session.query(Notification).filter(Notification.message.like("%Scenario A Corp%")).count() == 0

    # Scenario B: Inactive + LWD empty -> no premature notification
    up_b = client.put(f"/api/organizations/{org_id}", json={
        "status": "inactive",
        "lwd": None,
        "contract_signed_date": "2027-06-01",
        "contract_end_date": "2028-06-01",
    })
    assert up_b.status_code == 200
    assert up_b.json()["data"]["status"] == "inactive"
    assert up_b.json()["data"]["lwd"] is None
    assert db_session.query(Notification).filter(Notification.message.like("%Scenario A Corp%")).count() == 0

    # Scenario C: Inactive + LWD added -> Accounts notification generated
    up_c = client.put(f"/api/organizations/{org_id}", json={
        "status": "inactive",
        "lwd": "2027-09-30",
        "contract_signed_date": "2027-06-01",
        "contract_end_date": "2028-06-01",
    })
    assert up_c.status_code == 200
    assert up_c.json()["data"]["lwd"] == "2027-09-30"
    assert up_c.json()["data"]["contract_end_date"] == "2028-06-01"  # separate from LWD

    notifs_c = db_session.query(Notification).filter(Notification.message.like("%Scenario A Corp%")).all()
    assert len(notifs_c) >= 1
    msg = notifs_c[0].message
    assert "Scenario A Corp" in msg
    assert org_code in msg
    assert "Inactive" in msg
    assert "LWD: 2027-09-30" in msg
    assert "Notified at:" in msg
    count_after_c = len(notifs_c)

    # Scenario D: Inactive + same LWD saved again -> no duplicate notification
    up_d = client.put(f"/api/organizations/{org_id}", json={
        "status": "inactive",
        "lwd": "2027-09-30",
        "contract_signed_date": "2027-06-01",
        "contract_end_date": "2028-06-01",
    })
    assert up_d.status_code == 200
    assert db_session.query(Notification).filter(Notification.message.like("%Scenario A Corp%")).count() == count_after_c

    # Scenario E: Inactive + LWD updated -> LWD persisted, no unintended duplicate notification
    up_e = client.put(f"/api/organizations/{org_id}", json={
        "status": "inactive",
        "lwd": "2027-10-15",
        "contract_signed_date": "2027-06-01",
        "contract_end_date": "2028-06-01",
    })
    assert up_e.status_code == 200
    assert up_e.json()["data"]["lwd"] == "2027-10-15"
    assert db_session.query(Notification).filter(Notification.message.like("%Scenario A Corp%")).count() == count_after_c


def test_org_inactive_lwd_scenario_f_active_to_inactive(client, db_session):
    _ensure_accounts_user(db_session)
    db_session.query(Notification).delete()
    db_session.commit()

    res = client.post("/api/organizations", json=_base_org_payload("Scenario F Corp", status="active"))
    assert res.status_code == 201
    org_id = res.json()["data"]["id"]
    org_code = res.json()["data"]["organization_id"]

    # Scenario F: Active -> Inactive + LWD provided in same request
    up_f = client.put(f"/api/organizations/{org_id}", json={
        "status": "inactive",
        "lwd": "2027-11-30",
        "contract_signed_date": "2027-06-01",
        "contract_end_date": "2028-06-01",
    })
    assert up_f.status_code == 200
    assert up_f.json()["data"]["status"] == "inactive"
    assert up_f.json()["data"]["lwd"] == "2027-11-30"

    notifs = db_session.query(Notification).filter(Notification.message.like("%Scenario F Corp%")).all()
    assert len(notifs) >= 1
    assert org_code in notifs[0].message
    assert "Inactive" in notifs[0].message
    assert "LWD: 2027-11-30" in notifs[0].message
    assert "Notified at:" in notifs[0].message


def test_org_create_inactive_with_lwd_notifies_accounts(client, db_session):
    _ensure_accounts_user(db_session)
    db_session.query(Notification).delete()
    db_session.commit()

    res = client.post(
        "/api/organizations",
        json=_base_org_payload("Direct Inactive Corp", status="inactive", lwd="2027-12-01"),
    )
    assert res.status_code == 201
    assert res.json()["data"]["lwd"] == "2027-12-01"
    notifs = db_session.query(Notification).filter(Notification.message.like("%Direct Inactive Corp%")).all()
    assert len(notifs) >= 1
    assert "LWD: 2027-12-01" in notifs[0].message


# ── MANAGER FOLLOW-UP TESTS: HISTORICAL ORG EDIT DATES, INVENTORY SYNC, UNDER REPAIR / DISCARDED ──

def test_org_edit_allows_historical_contract_dates(client, db_session):
    from app.models.organization import Organization

    org = Organization(
        organization_id="ORG900",
        organization_name="Historical Contract Corp",
        status="active",
        contract_signed_date=date(2026, 12, 14),
        contract_end_date=date(2028, 1, 2),
        contact_number="9999999999",
        band="L1",
        rate="10",
        poc_name="Test POC",
        poc_contact="8888888888",
        poc_email_id="poc@hist.com",
        location="Mumbai",
        complete_address="Mumbai",
        gst_number="27AAAAA1111A1Z1",
        cgst=9.0,
        sgst=9.0,
    )
    db_session.add(org)
    db_session.commit()
    db_session.refresh(org)

    ok = client.put(f"/api/organizations/{org.id}", json={
        "contract_signed_date": "2026-12-14",
        "contract_end_date": "2028-01-02",
        "location": "Pune",
    })
    assert ok.status_code == 200, ok.text
    assert ok.json()["data"]["contract_signed_date"] == "2026-12-14"
    assert ok.json()["data"]["location"] == "Pune"

    bad = client.put(f"/api/organizations/{org.id}", json={
        "contract_signed_date": "2026-12-14",
        "contract_end_date": "2026-12-10",
    })
    assert bad.status_code == 422


def test_inventory_assign_syncs_employee_and_return_clears(client, db_session):
    emp = _seed_employee(db_session)

    assert client.post("/api/inventory/sim-cards", json={"sim_number": "9111111111", "operator": "Jio"}).status_code == 201
    assert client.post("/api/inventory/systems", json={"rm_code": "SYS900", "system_type": "Laptop", "brand": "HP"}).status_code == 201
    assert client.post("/api/inventory/keyboards", json={"rm_code": "KB900"}).status_code == 201
    assert client.post("/api/inventory/mice", json={"rm_code": "MS900"}).status_code == 201

    sim_id = client.get("/api/inventory/sim-cards").json()["data"][0]["id"]
    sys_id = client.get("/api/inventory/systems").json()["data"][0]["id"]
    kb_id = client.get("/api/inventory/keyboards").json()["data"][0]["id"]
    ms_id = client.get("/api/inventory/mice").json()["data"][0]["id"]

    r_sim = client.post(f"/api/inventory/sim-cards/{sim_id}/assign", json={"employee_id": emp.employee_id})
    r_sys = client.post(f"/api/inventory/systems/{sys_id}/assign", json={"employee_id": emp.employee_id})
    r_kb = client.post(f"/api/inventory/keyboards/{kb_id}/assign", json={"employee_id": emp.employee_id})
    r_ms = client.post(f"/api/inventory/mice/{ms_id}/assign", json={"employee_id": emp.employee_id})
    assert all(r.status_code == 200 for r in [r_sim, r_sys, r_kb, r_ms])
    assert r_sim.json()["data"]["status"] == "Assigned"
    assert r_sim.json()["data"]["current_user"] == "Test Recruiter"

    db_session.refresh(emp)
    assert emp.sim_card_number == "9111111111"
    assert emp.sim_card_assigned == "Yes"
    assert emp.laptop_number == "SYS900"
    assert emp.system_assigned == "Yes"
    assert emp.keyboard_number == "KB900"
    assert emp.mouse_number == "MS900"

    assert client.post(f"/api/inventory/sim-cards/{sim_id}/return").status_code == 200
    assert client.post(f"/api/inventory/systems/{sys_id}/return").status_code == 200
    db_session.refresh(emp)
    assert emp.sim_card_number is None
    assert emp.laptop_number is None


def test_inventory_under_repair_discarded_and_delete_all_categories(client, db_session):
    emp = _seed_employee(db_session)

    client.post("/api/inventory/sim-cards", json={"sim_number": "9222222222", "operator": "Airtel"})
    client.post("/api/inventory/systems", json={"rm_code": "SYS901", "system_type": "PC", "brand": "Dell"})
    client.post("/api/inventory/keyboards", json={"rm_code": "KB901"})
    client.post("/api/inventory/mice", json={"rm_code": "MS901"})
    client.post("/api/inventory/headphones", json={"rm_code": "HP901", "brand": "JBL", "location": "Mumbai"})

    sim_id = client.get("/api/inventory/sim-cards").json()["data"][0]["id"]
    sys_id = client.get("/api/inventory/systems").json()["data"][0]["id"]
    kb_id = client.get("/api/inventory/keyboards").json()["data"][0]["id"]
    ms_id = client.get("/api/inventory/mice").json()["data"][0]["id"]
    hp_id = client.get("/api/inventory/headphones").json()["data"][0]["id"]

    assert client.post(f"/api/inventory/sim-cards/{sim_id}/assign", json={"employee_id": emp.employee_id}).status_code == 200
    ur_sim = client.put(f"/api/inventory/sim-cards/{sim_id}/status", json={"status": "Under Repair", "remarks": "Network issue"})
    assert ur_sim.status_code == 200
    assert ur_sim.json()["data"]["status"] == "Under Repair"
    assert ur_sim.json()["data"]["status_remarks"] == "Network issue"
    assert ur_sim.json()["data"]["current_user_id"] is None
    db_session.refresh(emp)
    assert emp.sim_card_number is None

    assert client.post(f"/api/inventory/sim-cards/{sim_id}/assign", json={"employee_id": emp.employee_id}).status_code == 400

    filtered = client.get("/api/inventory/sim-cards?status=Under Repair").json()["data"]
    assert len(filtered) == 1 and filtered[0]["id"] == sim_id

    assert client.put(f"/api/inventory/systems/{sys_id}/status", json={"status": "Under Repair", "remarks": "SSD fault"}).status_code == 200
    assert client.put(f"/api/inventory/keyboards/{kb_id}/status", json={"status": "Discarded", "remarks": "Keys broken"}).status_code == 200
    assert client.put(f"/api/inventory/mice/{ms_id}/status", json={"status": "Discarded", "remarks": "Sensor dead"}).status_code == 200
    assert client.put(f"/api/inventory/headphones/{hp_id}/status", json={"status": "Under Repair", "remarks": "Left ear mute"}).status_code == 200

    assert client.get("/api/inventory/headphones?status=Under Repair").json()["data"][0]["status"] == "Under Repair"
    assert client.post(f"/api/inventory/keyboards/{kb_id}/assign", json={"employee_id": emp.employee_id}).status_code == 400

    assert client.put(f"/api/inventory/keyboards/{kb_id}/status", json={"status": "In Store"}).status_code == 200
    assert client.post(f"/api/inventory/keyboards/{kb_id}/assign", json={"employee_id": emp.employee_id}).status_code == 200

    assert client.delete(f"/api/inventory/keyboards/{kb_id}").status_code == 200
    db_session.refresh(emp)
    assert emp.keyboard_number is None


def test_admin_details_syncs_back_to_inventory(client, db_session):
    emp = _seed_employee(db_session)
    client.post("/api/inventory/sim-cards", json={"sim_number": "9333333333", "operator": "VI"})
    payload = {
        "outlook_mail_assigned": "Yes", "outlook_mail_id": "test@rm.in",
        "sim_card_assigned": "Yes", "sim_card_number": "9333333333",
        "gmail_configured": "Yes", "gmail_id": "t@gmail.com",
        "whatsapp_business_configured": "Yes", "system_assigned": "Yes",
        "monitor_number": "NA", "keyboard_number": "NA",
        "mouse_number": "NA", "laptop_number": "NA",
        "google_sheet_configured": "Yes", "linkedin_configured": "NA",
        "added_to_biometric": "Yes", "added_to_whatsapp_groups": "Yes",
        "insurance_policy_admitted": "NA", "id_card_admitted": "Yes",
    }
    res = client.put(f"/api/employees/{emp.id}/admin-details", json=payload)
    assert res.status_code == 200

    sim = [s for s in client.get("/api/inventory/sim-cards").json()["data"] if s["sim_number"] == "9333333333"][0]
    assert sim["status"] == "Assigned"
    assert sim["current_user_id"] == emp.employee_id
    assert sim["current_user"] == "Test Recruiter"
