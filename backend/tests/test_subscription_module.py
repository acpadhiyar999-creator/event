"""Backend tests for subscription module + profile update (manual payment)."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://event-platform-71.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN = {"email": "demo@bloomdecor.com", "password": "Demo@123"}
SUPER = {"email": "superadmin@platform.com", "password": "Admin@123"}
PHOTO = {"email": "admin@lenscraft.com", "password": "Demo@123"}


def _login(creds):
    r = requests.post(f"{API}/auth/login", json=creds, timeout=15)
    assert r.status_code == 200, f"Login failed for {creds['email']}: {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="module")
def admin_token():
    return _login(ADMIN)


@pytest.fixture(scope="module")
def super_token():
    return _login(SUPER)


def _h(t):
    return {"Authorization": f"Bearer {t}"}


# --- Profile ---
def test_profile_update_fields(admin_token):
    r = requests.put(f"{API}/auth/profile",
                     json={"first_name": "Demo", "last_name": "Admin", "phone": "+919999999999"},
                     headers=_h(admin_token), timeout=10)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d.get("first_name") == "Demo"
    assert d.get("phone") == "+919999999999"
    assert "password_hash" not in d


def test_profile_password_min_length(admin_token):
    r = requests.put(f"{API}/auth/profile", json={"password": "short"},
                     headers=_h(admin_token), timeout=10)
    assert r.status_code == 400


# --- Plans ---
def test_get_plans_returns_three_seeded(admin_token):
    r = requests.get(f"{API}/plans", headers=_h(admin_token), timeout=10)
    assert r.status_code == 200
    plans = r.json()
    assert isinstance(plans, list)
    assert len(plans) >= 3, f"Expected >=3 plans, got {len(plans)}"
    names = [p["name"] for p in plans]
    # Check seeded plan presence/prices
    prices = sorted([p["price"] for p in plans])
    assert 999 in prices or 999.0 in prices, f"Monthly 999 missing. names={names} prices={prices}"
    assert 2499 in prices or 2499.0 in prices
    assert 8999 in prices or 8999.0 in prices


def test_get_subscription_initial(admin_token):
    r = requests.get(f"{API}/subscription", headers=_h(admin_token), timeout=10)
    assert r.status_code == 200
    d = r.json()
    for k in ["status", "plan", "expires_at", "days_remaining"]:
        assert k in d, f"Missing key {k} in {d}"


# --- Super admin plans CRUD ---
def test_super_admin_can_list_plans(super_token):
    r = requests.get(f"{API}/super-admin/plans", headers=_h(super_token), timeout=10)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_super_admin_plan_crud_and_assign(super_token, admin_token):
    # CREATE
    payload = {"name": "TEST_Weekly", "duration_days": 7, "price": 199, "description": "test plan"}
    cr = requests.post(f"{API}/super-admin/plans", json=payload, headers=_h(super_token), timeout=10)
    assert cr.status_code == 200, cr.text
    plan = cr.json()
    assert plan["name"] == "TEST_Weekly"
    assert plan["duration_days"] == 7
    plan_id = plan["id"]

    # ASSIGN to Bloom Decor company
    cs = requests.get(f"{API}/super-admin/companies", headers=_h(super_token), timeout=10)
    assert cs.status_code == 200
    companies = cs.json()
    bloom = next((c for c in companies if "bloom" in c.get("name", "").lower()), companies[0])
    company_id = bloom["id"]

    ar = requests.post(f"{API}/super-admin/companies/{company_id}/assign-plan",
                       json={"plan_id": plan_id}, headers=_h(super_token), timeout=10)
    assert ar.status_code == 200, ar.text
    assert ar.json().get("ok") is True

    # Tenant sees it
    sub = requests.get(f"{API}/subscription", headers=_h(admin_token), timeout=10)
    assert sub.status_code == 200
    sd = sub.json()
    assert sd["status"] == "active"
    assert sd["plan"] and sd["plan"]["id"] == plan_id
    # days_remaining should be ~6-7 (since duration 7 days; date diff)
    assert sd["days_remaining"] is not None
    assert 5 <= sd["days_remaining"] <= 7, f"days_remaining unexpected: {sd['days_remaining']}"

    # DELETE plan
    dr = requests.delete(f"{API}/super-admin/plans/{plan_id}", headers=_h(super_token), timeout=10)
    assert dr.status_code == 200


def test_non_super_admin_cannot_create_plan(admin_token):
    r = requests.post(f"{API}/super-admin/plans",
                      json={"name": "X", "duration_days": 1, "price": 1},
                      headers=_h(admin_token), timeout=10)
    assert r.status_code in (401, 403)


# --- Photography demo ---
def test_photography_demo_login_and_bookings():
    try:
        token = _login(PHOTO)
    except AssertionError as e:
        pytest.skip(f"Photography demo unavailable: {e}")
    r = requests.get(f"{API}/bookings?page=1&page_size=20", headers=_h(token), timeout=15)
    assert r.status_code == 200, r.text
    # Response may be list or dict with items
    body = r.json()
    if isinstance(body, dict):
        total = body.get("total") or len(body.get("items", []))
    else:
        total = len(body)
    # We expect ~110 bookings total
    assert total >= 20, f"Photography bookings count low: {total}"
