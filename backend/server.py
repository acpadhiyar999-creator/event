from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import bcrypt
import jwt as pyjwt
from datetime import datetime, timezone, timedelta, date, time
from typing import List, Optional, Any, Dict
from fastapi import FastAPI, APIRouter, Depends, HTTPException, Request, Response, Query
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
from io import BytesIO
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.units import mm

# ---------- Setup ----------
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALG = "HS256"

app = FastAPI(title="Event Service Manager API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("esm")


# ---------- Helpers ----------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


def hash_password(pwd: str) -> str:
    return bcrypt.hashpw(pwd.encode(), bcrypt.gensalt()).decode()


def verify_password(pwd: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pwd.encode(), hashed.encode())
    except Exception:
        return False


def create_token(user_id: str, ttl_minutes: int = 60 * 24 * 7) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ttl_minutes),
        "iat": datetime.now(timezone.utc),
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def decode_token(token: str) -> Optional[dict]:
    try:
        return pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except Exception:
        return None


def strip_id(d: dict) -> dict:
    if d and "_id" in d:
        d.pop("_id", None)
    return d


async def get_current_user(request: Request) -> dict:
    token = None
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        token = auth[7:]
    if not token:
        token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    payload = decode_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": payload["sub"]})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    user = strip_id(user)
    user.pop("password_hash", None)
    return user


async def require_role(user: dict, roles: List[str]):
    if user.get("role") not in roles:
        raise HTTPException(status_code=403, detail="Insufficient permissions")


async def log_activity(company_id: Optional[str], user_id: str, action: str, entity_type: str, entity_id: str, details: str = ""):
    await db.activity_logs.insert_one({
        "id": new_id(),
        "company_id": company_id,
        "user_id": user_id,
        "action_type": action,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "details": details,
        "timestamp": now_iso(),
    })


# ---------- Models ----------
class RegisterIn(BaseModel):
    company_name: str
    email: EmailStr
    password: str
    company_type_id: Optional[str] = None


class LoginIn(BaseModel):
    email: Optional[str] = None
    mobile: Optional[str] = None
    password: str


class ProfileUpdateIn(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    password: Optional[str] = None


class PlanAssignIn(BaseModel):
    plan: str  # trial, monthly, quarterly, yearly, custom
    custom_price: Optional[float] = None
    duration_days: int = 30


class CompanyTypeIn(BaseModel):
    name: str
    description: Optional[str] = ""
    icon: Optional[str] = ""
    status: str = "active"
    display_order: int = 0


class CompanyUpdateIn(BaseModel):
    name: Optional[str] = None
    logo_url: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    website_url: Optional[str] = None
    gst_number: Optional[str] = None
    description: Optional[str] = None
    timezone: Optional[str] = None
    currency: Optional[str] = None
    tax_rate: Optional[float] = None
    invoice_prefix: Optional[str] = None
    onboarding_complete: Optional[bool] = None
    company_type_id: Optional[str] = None


class EventTypeIn(BaseModel):
    name: str
    description: Optional[str] = ""
    icon: Optional[str] = ""
    status: str = "active"
    display_order: int = 0


class CustomFieldIn(BaseModel):
    field_name: str
    field_type: str  # text, textarea, number, date, dropdown, checkbox, radio, multiselect, file
    field_category: str  # event, client
    event_type_id: Optional[str] = None
    required: bool = False
    show_in_invoice: bool = False
    help_text: Optional[str] = ""
    default_value: Optional[str] = ""
    options: List[str] = []
    display_order: int = 0
    show_in_invoice: bool = False


class ClientIn(BaseModel):
    name: str
    phone: str
    email: Optional[str] = ""
    address: Optional[str] = ""
    city: Optional[str] = ""
    state: Optional[str] = ""
    pincode: Optional[str] = ""
    client_type: str = "individual"
    notes: Optional[str] = ""
    tags: List[str] = []
    custom_field_values: Dict[str, Any] = {}


class BookingIn(BaseModel):
    event_type_id: str
    client_id: str
    assigned_employee_ids: List[str] = []
    event_date: str
    start_time: str
    end_time: str
    location: str
    status: str = "pending"
    custom_field_values: Dict[str, Any] = {}
    special_instructions: Optional[str] = ""


class BookingUpdate(BaseModel):
    event_type_id: Optional[str] = None
    client_id: Optional[str] = None
    assigned_employee_ids: Optional[List[str]] = None
    event_date: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    location: Optional[str] = None
    status: Optional[str] = None
    custom_field_values: Optional[Dict[str, Any]] = None
    special_instructions: Optional[str] = None
    cancellation_reason: Optional[str] = None
    cancellation_notes: Optional[str] = None


class LineItem(BaseModel):
    description: str
    quantity: float = 1
    rate: float = 0
    amount: float = 0


class InvoiceIn(BaseModel):
    booking_id: str
    invoice_date: Optional[str] = None
    due_date: Optional[str] = None
    line_items: List[LineItem] = []
    discount_amount: float = 0
    discount_percentage: float = 0
    tax_rate: float = 0
    payment_terms: Optional[str] = ""
    terms_conditions: Optional[str] = ""
    notes: Optional[str] = ""


class InvoiceUpdate(BaseModel):
    line_items: Optional[List[LineItem]] = None
    discount_amount: Optional[float] = None
    discount_percentage: Optional[float] = None
    tax_rate: Optional[float] = None
    payment_terms: Optional[str] = None
    terms_conditions: Optional[str] = None
    notes: Optional[str] = None
    due_date: Optional[str] = None


class ApprovalAction(BaseModel):
    action: str  # approve, reject, request_changes
    comments: Optional[str] = ""


class PaymentIn(BaseModel):
    invoice_id: str
    amount: float
    payment_method: str
    payment_reference: Optional[str] = ""
    payment_date: str
    notes: Optional[str] = ""


class UserInviteIn(BaseModel):
    email: EmailStr
    first_name: str
    last_name: str
    role: str  # manager, employee, viewer
    phone: Optional[str] = ""
    password: str = "Welcome@123"


class PaymentOptionIn(BaseModel):
    payment_method: str
    display_name: str
    account_details: Optional[str] = ""
    instructions: Optional[str] = ""
    show_on_invoice: bool = True
    is_default: bool = False
    is_enabled: bool = True


class TermsIn(BaseModel):
    content: str
    show_on_invoice: bool = True


class SendCommunicationIn(BaseModel):
    invoice_id: Optional[str] = None
    booking_id: Optional[str] = None
    client_id: str
    type: str  # whatsapp or email
    subject: Optional[str] = ""
    message: str


# ---------- Calculation helpers ----------
def calc_invoice_totals(line_items: List[dict], discount_amount: float, discount_percentage: float, tax_rate: float, gst_mode: str = "excluded") -> dict:
    subtotal = sum(float(it.get("quantity", 0)) * float(it.get("rate", 0)) for it in line_items)
    for it in line_items:
        it["amount"] = float(it.get("quantity", 0)) * float(it.get("rate", 0))
    discount = float(discount_amount or 0)
    if discount_percentage and discount_percentage > 0:
        discount = subtotal * (float(discount_percentage) / 100.0)
    subtotal_after = max(subtotal - discount, 0)
    tr = float(tax_rate or 0)
    if gst_mode == "none":
        tax_amount = 0; total = subtotal_after
    elif gst_mode == "included":
        # entered rate already contains GST; back-calculate
        tax_amount = subtotal_after - (subtotal_after / (1 + tr / 100.0)) if tr > 0 else 0
        total = subtotal_after
    else:  # excluded
        tax_amount = subtotal_after * (tr / 100.0)
        total = subtotal_after + tax_amount
    return {
        "subtotal": round(subtotal, 2),
        "discount_amount": round(discount, 2),
        "subtotal_after_discount": round(subtotal_after, 2),
        "tax_amount": round(tax_amount, 2),
        "total_amount": round(total, 2),
    }


# ============================================================
# AUTH ROUTES
# ============================================================
class ProfileUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone: Optional[str] = None
    password: Optional[str] = None


@api.put("/auth/profile")
async def update_profile(data: ProfileUpdate, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in data.model_dump().items() if v not in [None, ""] and k != "password"}
    if data.password:
        if len(data.password) < 8:
            raise HTTPException(400, "Password must be at least 8 characters")
        updates["password_hash"] = hash_password(data.password)
    await db.users.update_one({"id": user["id"]}, {"$set": updates})
    u = await db.users.find_one({"id": user["id"]}, {"password_hash": 0})
    return strip_id(u)


class PlanIn(BaseModel):
    name: str
    duration_days: int
    price: float
    description: Optional[str] = ""
    is_active: bool = True


@api.get("/plans")
async def list_plans(user: dict = Depends(get_current_user)):
    items = await db.plans.find({"is_active": True}).sort("price", 1).to_list(100)
    return [strip_id(i) for i in items]


@api.get("/subscription")
async def my_subscription(user: dict = Depends(get_current_user)):
    if not user.get("company_id"):
        raise HTTPException(404, "No company")
    c = await db.companies.find_one({"id": user["company_id"]})
    plan = None
    if c.get("plan_id"):
        plan = await db.plans.find_one({"id": c["plan_id"]})
    expires = c.get("subscription_expires_at")
    days_remaining = None
    if expires:
        try:
            exp_dt = datetime.fromisoformat(expires.replace("Z", "+00:00"))
            days_remaining = (exp_dt.date() - datetime.now(timezone.utc).date()).days
        except Exception: pass
    return {"status": c.get("subscription_status", "trial"), "plan": strip_id(plan) if plan else None, "expires_at": expires, "days_remaining": days_remaining}


@api.get("/super-admin/plans")
async def sa_list_plans(user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    items = await db.plans.find({}).to_list(100)
    return [strip_id(i) for i in items]


@api.post("/super-admin/plans")
async def sa_create_plan(data: PlanIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    doc = {"id": new_id(), **data.model_dump(), "created_at": now_iso()}
    await db.plans.insert_one(doc)
    return strip_id(doc)


@api.put("/super-admin/plans/{plan_id}")
async def sa_update_plan(plan_id: str, data: PlanIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    await db.plans.update_one({"id": plan_id}, {"$set": data.model_dump()})
    return strip_id(await db.plans.find_one({"id": plan_id}))


@api.delete("/super-admin/plans/{plan_id}")
async def sa_delete_plan(plan_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    await db.plans.delete_one({"id": plan_id})
    return {"ok": True}


@api.post("/super-admin/companies/{company_id}/assign-plan")
async def sa_assign_plan(company_id: str, payload: dict, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    plan_id = payload.get("plan_id")
    plan = await db.plans.find_one({"id": plan_id})
    if not plan:
        raise HTTPException(404, "Plan not found")
    expires = (datetime.now(timezone.utc) + timedelta(days=plan["duration_days"])).isoformat()
    await db.companies.update_one({"id": company_id}, {"$set": {
        "plan_id": plan_id, "subscription_status": "active", "subscription_expires_at": expires,
        "subscription_plan": plan["name"],
    }})
    return {"ok": True, "expires_at": expires, "plan": plan["name"]}


@api.post("/auth/register")
async def register(data: RegisterIn, response: Response):
    email = data.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Create company
    company_id = new_id()
    company = {
        "id": company_id,
        "name": data.company_name,
        "email": email,
        "phone": "",
        "address": "",
        "website_url": "",
        "logo_url": "",
        "gst_number": "",
        "description": "",
        "company_type_id": data.company_type_id or "",
        "timezone": "Asia/Kolkata",
        "currency": "INR",
        "tax_rate": 0.0,
        "financial_year_start": "Apr",
        "invoice_prefix": "INV",
        "invoice_start_number": 1,
        "next_invoice_number": 1,
        "subscription_plan": "trial",
        "subscription_status": "active",
        "trial_started_at": now_iso(),
        "subscription_expires_at": (datetime.now(timezone.utc) + timedelta(days=14)).isoformat(),
        "gst_mode": "excluded",
        "onboarding_complete": False,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.companies.insert_one(company)

    # Create admin user
    user_id = new_id()
    user = {
        "id": user_id,
        "company_id": company_id,
        "email": email,
        "password_hash": hash_password(data.password),
        "first_name": data.company_name.split()[0] if data.company_name else "Admin",
        "last_name": "Owner",
        "phone": "",
        "role": "admin",
        "status": "active",
        "email_verified": True,
        "created_at": now_iso(),
    }
    await db.users.insert_one(user)

    token = create_token(user_id)
    response.set_cookie("access_token", token, httponly=True, samesite="lax", max_age=60 * 60 * 24 * 7, path="/")
    user_clean = strip_id({**user})
    user_clean.pop("password_hash", None)
    return {"token": token, "user": user_clean, "company": strip_id({**company})}


@api.post("/auth/login")
async def login(data: LoginIn, response: Response):
    if not data.email and not data.mobile:
        raise HTTPException(400, "Email or mobile required")
    q = {"email": data.email.lower()} if data.email else {"phone": data.mobile}
    user = await db.users.find_one(q)
    if not user or not verify_password(data.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if user.get("status") != "active":
        raise HTTPException(status_code=403, detail="Account inactive")
    await db.users.update_one({"id": user["id"]}, {"$set": {"last_login_at": now_iso()}})

    token = create_token(user["id"])
    response.set_cookie("access_token", token, httponly=True, samesite="lax", max_age=60 * 60 * 24 * 7, path="/")
    user = strip_id(user)
    user.pop("password_hash", None)
    company = None
    if user.get("company_id"):
        company = await db.companies.find_one({"id": user["company_id"]})
        company = strip_id(company) if company else None
    return {"token": token, "user": user, "company": company}


@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    company = None
    if user.get("company_id"):
        company = await db.companies.find_one({"id": user["company_id"]})
        company = strip_id(company) if company else None
    return {"user": user, "company": company}


# ============================================================
# COMPANY TYPES (System / Super Admin)
# ============================================================
@api.get("/company-types")
async def list_company_types():
    items = await db.company_types.find({"status": "active"}).sort("display_order", 1).to_list(200)
    return [strip_id(i) for i in items]


@api.post("/company-types")
async def create_company_type(data: CompanyTypeIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    doc = {"id": new_id(), **data.model_dump(), "created_at": now_iso()}
    await db.company_types.insert_one(doc)
    return strip_id(doc)


@api.put("/company-types/{type_id}")
async def update_company_type(type_id: str, data: CompanyTypeIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    await db.company_types.update_one({"id": type_id}, {"$set": data.model_dump()})
    doc = await db.company_types.find_one({"id": type_id})
    return strip_id(doc)


# ============================================================
# COMPANY (current tenant)
# ============================================================
@api.get("/company")
async def get_company(user: dict = Depends(get_current_user)):
    if not user.get("company_id"):
        raise HTTPException(404, "No company")
    c = await db.companies.find_one({"id": user["company_id"]})
    return strip_id(c) if c else None


@api.put("/company")
async def update_company(data: CompanyUpdateIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    updates["updated_at"] = now_iso()
    await db.companies.update_one({"id": user["company_id"]}, {"$set": updates})
    c = await db.companies.find_one({"id": user["company_id"]})
    await log_activity(user["company_id"], user["id"], "updated", "company", user["company_id"], "Company profile updated")
    return strip_id(c)


# ============================================================
# EVENT TYPES (per company)
# ============================================================
@api.get("/event-types")
async def list_event_types(user: dict = Depends(get_current_user)):
    items = await db.event_types.find({"company_id": user["company_id"], "deleted_at": None}).sort("display_order", 1).to_list(500)
    return [strip_id(i) for i in items]


@api.post("/event-types")
async def create_event_type(data: EventTypeIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    doc = {
        "id": new_id(),
        "company_id": user["company_id"],
        **data.model_dump(),
        "deleted_at": None,
        "created_at": now_iso(),
    }
    await db.event_types.insert_one(doc)
    await log_activity(user["company_id"], user["id"], "created", "event_type", doc["id"], f"Event type: {data.name}")
    return strip_id(doc)


@api.put("/event-types/{etype_id}")
async def update_event_type(etype_id: str, data: EventTypeIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    await db.event_types.update_one({"id": etype_id, "company_id": user["company_id"]}, {"$set": data.model_dump()})
    doc = await db.event_types.find_one({"id": etype_id})
    return strip_id(doc)


@api.delete("/event-types/{etype_id}")
async def delete_event_type(etype_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    await db.event_types.update_one({"id": etype_id, "company_id": user["company_id"]}, {"$set": {"deleted_at": now_iso()}})
    return {"ok": True}


# ============================================================
# CUSTOM FIELDS
# ============================================================
@api.get("/custom-fields")
async def list_custom_fields(category: Optional[str] = None, event_type_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    q: dict = {"company_id": user["company_id"], "deleted_at": None}
    if category:
        q["field_category"] = category
    if event_type_id:
        q["event_type_id"] = event_type_id
    items = await db.custom_fields.find(q).sort("display_order", 1).to_list(500)
    return [strip_id(i) for i in items]


@api.post("/custom-fields")
async def create_custom_field(data: CustomFieldIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    doc = {
        "id": new_id(),
        "company_id": user["company_id"],
        **data.model_dump(),
        "deleted_at": None,
        "created_at": now_iso(),
    }
    await db.custom_fields.insert_one(doc)
    return strip_id(doc)


@api.put("/custom-fields/{field_id}")
async def update_custom_field(field_id: str, data: CustomFieldIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    await db.custom_fields.update_one({"id": field_id, "company_id": user["company_id"]}, {"$set": data.model_dump()})
    doc = await db.custom_fields.find_one({"id": field_id})
    return strip_id(doc)


@api.delete("/custom-fields/{field_id}")
async def delete_custom_field(field_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    await db.custom_fields.update_one({"id": field_id, "company_id": user["company_id"]}, {"$set": {"deleted_at": now_iso()}})
    return {"ok": True}


# ============================================================
# CLIENTS
# ============================================================
@api.get("/clients")
async def list_clients(search: Optional[str] = None, user: dict = Depends(get_current_user)):
    q: dict = {"company_id": user["company_id"], "deleted_at": None}
    if search:
        q["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
        ]
    items = await db.clients.find(q).sort("created_at", -1).to_list(500)
    return [strip_id(i) for i in items]


@api.get("/clients/{client_id}")
async def get_client(client_id: str, user: dict = Depends(get_current_user)):
    c = await db.clients.find_one({"id": client_id, "company_id": user["company_id"]})
    if not c:
        raise HTTPException(404, "Client not found")
    return strip_id(c)


@api.post("/clients")
async def create_client(data: ClientIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin", "manager"])
    doc = {
        "id": new_id(),
        "company_id": user["company_id"],
        **data.model_dump(),
        "total_bookings": 0,
        "total_spent": 0,
        "last_booking_date": None,
        "deleted_at": None,
        "created_at": now_iso(),
    }
    await db.clients.insert_one(doc)
    return strip_id(doc)


@api.put("/users/{user_id}/role")
async def change_role(user_id: str, payload: dict, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    role = payload.get("role")
    if role not in ["admin", "manager", "employee", "viewer"]:
        raise HTTPException(400, "Invalid role")
    if user_id == user["id"] and role != "admin":
        raise HTTPException(400, "You cannot downgrade your own admin role")
    target = await db.users.find_one({"id": user_id, "company_id": user["company_id"]})
    if target and target.get("role") == "admin" and role != "admin":
        admin_count = await db.users.count_documents({"company_id": user["company_id"], "role": "admin", "status": "active"})
        if admin_count <= 1:
            raise HTTPException(400, "Must keep at least one admin")
    await db.users.update_one({"id": user_id, "company_id": user["company_id"]}, {"$set": {"role": role}})
    return {"ok": True}


@api.put("/clients/{client_id}")
async def update_client(client_id: str, data: ClientIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin", "manager"])
    await db.clients.update_one({"id": client_id, "company_id": user["company_id"]}, {"$set": data.model_dump()})
    doc = await db.clients.find_one({"id": client_id})
    return strip_id(doc)


@api.delete("/clients/{client_id}")
async def delete_client(client_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    await db.clients.update_one({"id": client_id, "company_id": user["company_id"]}, {"$set": {"deleted_at": now_iso()}})
    return {"ok": True}


# ============================================================
# BOOKINGS
# ============================================================
@api.get("/bookings")
async def list_bookings(status: Optional[str] = None, event_type_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    q: dict = {"company_id": user["company_id"], "deleted_at": None}
    if status:
        q["status"] = status
    if event_type_id:
        q["event_type_id"] = event_type_id
    # employees only see their own
    if user.get("role") == "employee":
        q["assigned_employee_ids"] = user["id"]
    items = await db.bookings.find(q).sort("event_date", -1).to_list(1000)
    # enrich
    for b in items:
        strip_id(b)
        client = await db.clients.find_one({"id": b.get("client_id")}, {"name": 1, "phone": 1})
        b["client"] = {"name": client.get("name"), "phone": client.get("phone")} if client else None
        et = await db.event_types.find_one({"id": b.get("event_type_id")}, {"name": 1, "icon": 1})
        b["event_type"] = {"name": et.get("name"), "icon": et.get("icon", "")} if et else None
    return items


@api.get("/bookings/{booking_id}")
async def get_booking(booking_id: str, user: dict = Depends(get_current_user)):
    b = await db.bookings.find_one({"id": booking_id, "company_id": user["company_id"]})
    if not b:
        raise HTTPException(404, "Not found")
    strip_id(b)
    client = await db.clients.find_one({"id": b.get("client_id")})
    b["client"] = strip_id(client) if client else None
    et = await db.event_types.find_one({"id": b.get("event_type_id")})
    b["event_type"] = strip_id(et) if et else None
    employees = []
    for eid in (b.get("assigned_employee_ids") or []):
        emp = await db.users.find_one({"id": eid}, {"first_name": 1, "last_name": 1, "email": 1, "id": 1})
        if emp:
            employees.append(strip_id(emp))
    b["employees"] = employees
    invoices = await db.invoices.find({"booking_id": booking_id, "deleted_at": None}).to_list(50)
    b["invoices"] = [strip_id(i) for i in invoices]
    return b


@api.post("/bookings")
async def create_booking(data: BookingIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin", "manager"])
    doc = {
        "id": new_id(),
        "company_id": user["company_id"],
        **data.model_dump(),
        "created_by": user["id"],
        "deleted_at": None,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.bookings.insert_one(doc)
    await db.clients.update_one({"id": data.client_id}, {"$inc": {"total_bookings": 1}, "$set": {"last_booking_date": data.event_date}})
    await log_activity(user["company_id"], user["id"], "created", "booking", doc["id"], f"Booking created for {data.event_date}")
    return strip_id(doc)


@api.put("/bookings/{booking_id}")
async def update_booking(booking_id: str, data: BookingUpdate, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin", "manager"])
    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    updates["updated_at"] = now_iso()
    if data.status == "cancelled":
        updates["cancellation_date"] = now_iso()
    await db.bookings.update_one({"id": booking_id, "company_id": user["company_id"]}, {"$set": updates})
    doc = await db.bookings.find_one({"id": booking_id})
    await log_activity(user["company_id"], user["id"], "updated", "booking", booking_id, "Booking updated")
    return strip_id(doc)


@api.delete("/bookings/{booking_id}")
async def delete_booking(booking_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    await db.bookings.update_one({"id": booking_id, "company_id": user["company_id"]}, {"$set": {"deleted_at": now_iso()}})
    return {"ok": True}


# ============================================================
# INVOICES
# ============================================================
async def _next_invoice_number(company_id: str) -> str:
    company = await db.companies.find_one({"id": company_id})
    prefix = company.get("invoice_prefix") or "INV"
    n = company.get("next_invoice_number") or 1
    await db.companies.update_one({"id": company_id}, {"$set": {"next_invoice_number": n + 1}})
    return f"{prefix}-{str(n).zfill(4)}"


@api.get("/invoices")
async def list_invoices(status: Optional[str] = None, user: dict = Depends(get_current_user)):
    q: dict = {"company_id": user["company_id"], "deleted_at": None}
    if status:
        q["status"] = status
    items = await db.invoices.find(q).sort("created_at", -1).to_list(1000)
    for i in items:
        strip_id(i)
        client = await db.clients.find_one({"id": i.get("client_id")}, {"name": 1, "phone": 1})
        i["client"] = strip_id(client) if client else None
    return items


@api.get("/invoices/{invoice_id}")
async def get_invoice(invoice_id: str, user: dict = Depends(get_current_user)):
    inv = await db.invoices.find_one({"id": invoice_id, "company_id": user["company_id"]})
    if not inv:
        raise HTTPException(404, "Not found")
    strip_id(inv)
    client = await db.clients.find_one({"id": inv.get("client_id")})
    inv["client"] = strip_id(client) if client else None
    booking = await db.bookings.find_one({"id": inv.get("booking_id")})
    inv["booking"] = strip_id(booking) if booking else None
    revisions = await db.invoice_revisions.find({"invoice_id": invoice_id}).sort("change_timestamp", -1).to_list(100)
    inv["revisions"] = [strip_id(r) for r in revisions]
    payments = await db.payments.find({"invoice_id": invoice_id}).to_list(100)
    inv["payments"] = [strip_id(p) for p in payments]
    return inv


@api.post("/invoices")
async def create_invoice(data: InvoiceIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin", "manager"])
    booking = await db.bookings.find_one({"id": data.booking_id, "company_id": user["company_id"]})
    if not booking:
        raise HTTPException(404, "Booking not found")
    company = await db.companies.find_one({"id": user["company_id"]})
    gst_mode = (company or {}).get("gst_mode", "excluded")
    line_items = [li.model_dump() for li in data.line_items]
    totals = calc_invoice_totals(line_items, data.discount_amount, data.discount_percentage, data.tax_rate, gst_mode)
    inv_number = await _next_invoice_number(user["company_id"])
    doc = {
        "id": new_id(),
        "company_id": user["company_id"],
        "booking_id": data.booking_id,
        "client_id": booking["client_id"],
        "invoice_number": inv_number,
        "invoice_date": data.invoice_date or datetime.now(timezone.utc).date().isoformat(),
        "due_date": data.due_date,
        "status": "draft",
        "created_by": user["id"],
        "line_items": line_items,
        "discount_amount": totals["discount_amount"],
        "discount_percentage": data.discount_percentage,
        "subtotal": totals["subtotal"],
        "subtotal_after_discount": totals["subtotal_after_discount"],
        "tax_rate": data.tax_rate,
        "tax_amount": totals["tax_amount"],
        "total_amount": totals["total_amount"],
        "payment_terms": data.payment_terms,
        "terms_conditions": data.terms_conditions,
        "notes": data.notes,
        "payment_status": "unpaid",
        "amount_paid": 0,
        "amount_outstanding": totals["total_amount"],
        "current_version": 1,
        "sent_via": [],
        "deleted_at": None,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.invoices.insert_one(doc)
    await db.invoice_revisions.insert_one({
        "id": new_id(), "invoice_id": doc["id"], "version_number": 1,
        "line_items": line_items, "total_amount": doc["total_amount"],
        "changed_by": user["id"], "change_type": "created",
        "change_timestamp": now_iso(),
    })
    await log_activity(user["company_id"], user["id"], "created", "invoice", doc["id"], f"Invoice {inv_number} created")
    return strip_id(doc)


@api.put("/invoices/{invoice_id}")
async def update_invoice(invoice_id: str, data: InvoiceUpdate, user: dict = Depends(get_current_user)):
    inv = await db.invoices.find_one({"id": invoice_id, "company_id": user["company_id"]})
    if not inv:
        raise HTTPException(404, "Not found")
    # Manager can edit only draft/changes_requested. Admin can edit any.
    if user["role"] not in ["admin", "manager"]:
        raise HTTPException(403, "Forbidden")
    # Only admin can edit approved/sent/paid invoices
    if user["role"] == "manager" and inv["status"] not in ["draft", "changes_requested", "rejected"]:
        raise HTTPException(403, "Only admin can edit approved invoices")
    updates: dict = {}
    if data.line_items is not None:
        line_items = [li.model_dump() for li in data.line_items]
        tax_rate = data.tax_rate if data.tax_rate is not None else inv.get("tax_rate", 0)
        d_amt = data.discount_amount if data.discount_amount is not None else inv.get("discount_amount", 0)
        d_pct = data.discount_percentage if data.discount_percentage is not None else inv.get("discount_percentage", 0)
        totals = calc_invoice_totals(line_items, d_amt, d_pct, tax_rate)
        updates.update({
            "line_items": line_items,
            "subtotal": totals["subtotal"],
            "discount_amount": totals["discount_amount"],
            "subtotal_after_discount": totals["subtotal_after_discount"],
            "tax_amount": totals["tax_amount"],
            "total_amount": totals["total_amount"],
            "amount_outstanding": totals["total_amount"] - inv.get("amount_paid", 0),
            "tax_rate": tax_rate,
            "discount_percentage": d_pct,
        })
    for f in ["payment_terms", "terms_conditions", "notes", "due_date"]:
        v = getattr(data, f)
        if v is not None:
            updates[f] = v
    updates["updated_at"] = now_iso()
    updates["current_version"] = inv.get("current_version", 1) + 1
    await db.invoices.update_one({"id": invoice_id}, {"$set": updates})
    await db.invoice_revisions.insert_one({
        "id": new_id(), "invoice_id": invoice_id,
        "version_number": updates["current_version"],
        "line_items": updates.get("line_items", inv.get("line_items", [])),
        "total_amount": updates.get("total_amount", inv.get("total_amount", 0)),
        "changed_by": user["id"], "change_type": "edited",
        "change_timestamp": now_iso(),
    })
    doc = await db.invoices.find_one({"id": invoice_id})
    return strip_id(doc)


@api.post("/invoices/{invoice_id}/submit")
async def submit_invoice(invoice_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin", "manager"])
    await db.invoices.update_one(
        {"id": invoice_id, "company_id": user["company_id"]},
        {"$set": {"status": "pending_approval", "submitted_by": user["id"], "submitted_at": now_iso()}}
    )
    await log_activity(user["company_id"], user["id"], "submitted", "invoice", invoice_id, "Invoice submitted for approval")
    doc = await db.invoices.find_one({"id": invoice_id})
    return strip_id(doc)


@api.post("/invoices/{invoice_id}/approval")
async def approve_invoice(invoice_id: str, data: ApprovalAction, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    status_map = {"approve": "approved", "reject": "rejected", "request_changes": "changes_requested"}
    new_status = status_map.get(data.action)
    if not new_status:
        raise HTTPException(400, "Invalid action")
    update = {"status": new_status, "approved_by": user["id"] if data.action == "approve" else None,
              "approved_at": now_iso() if data.action == "approve" else None,
              "rejection_reason": data.comments if data.action != "approve" else None}
    await db.invoices.update_one({"id": invoice_id, "company_id": user["company_id"]}, {"$set": update})
    await log_activity(user["company_id"], user["id"], data.action, "invoice", invoice_id, data.comments or "")
    doc = await db.invoices.find_one({"id": invoice_id})
    return strip_id(doc)


@api.post("/invoices/{invoice_id}/send")
async def send_invoice(invoice_id: str, payload: SendCommunicationIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin", "manager"])
    inv = await db.invoices.find_one({"id": invoice_id, "company_id": user["company_id"]})
    if not inv:
        raise HTTPException(404, "Not found")
    # log communication (mocked send)
    client = await db.clients.find_one({"id": inv["client_id"]})
    comm = {
        "id": new_id(),
        "company_id": user["company_id"],
        "invoice_id": invoice_id,
        "booking_id": inv.get("booking_id"),
        "client_id": inv["client_id"],
        "communication_type": payload.type,
        "recipient": client.get("phone") if payload.type == "whatsapp" else client.get("email"),
        "message_body": payload.message,
        "subject": payload.subject,
        "status": "sent",
        "sent_by": user["id"],
        "sent_at": now_iso(),
    }
    await db.communication_logs.insert_one(comm)
    sent_via = list(set((inv.get("sent_via") or []) + [payload.type]))
    await db.invoices.update_one({"id": invoice_id}, {"$set": {"status": "sent", "sent_at": now_iso(), "sent_via": sent_via}})
    await log_activity(user["company_id"], user["id"], "sent", "invoice", invoice_id, f"Sent via {payload.type}")
    return {"ok": True, "communication_id": comm["id"]}


@api.delete("/invoices/{invoice_id}")
async def delete_invoice(invoice_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    await db.invoices.update_one({"id": invoice_id, "company_id": user["company_id"]}, {"$set": {"deleted_at": now_iso()}})
    return {"ok": True}


@api.get("/invoices/{invoice_id}/pdf")
async def invoice_pdf(invoice_id: str, user: dict = Depends(get_current_user)):
    inv = await db.invoices.find_one({"id": invoice_id, "company_id": user["company_id"]})
    if not inv:
        raise HTTPException(404, "Not found")
    company = await db.companies.find_one({"id": user["company_id"]})
    client = await db.clients.find_one({"id": inv["client_id"]})
    booking = await db.bookings.find_one({"id": inv["booking_id"]})

    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=20 * mm, bottomMargin=20 * mm)
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("h1", parent=styles["Heading1"], fontSize=22, textColor=colors.HexColor("#0A0A0A"), spaceAfter=4)
    small = ParagraphStyle("small", parent=styles["Normal"], fontSize=8, textColor=colors.HexColor("#52525B"))
    normal = ParagraphStyle("normal", parent=styles["Normal"], fontSize=10, textColor=colors.HexColor("#0A0A0A"))
    label = ParagraphStyle("label", parent=styles["Normal"], fontSize=8, textColor=colors.HexColor("#52525B"), spaceAfter=2)
    story: list = []

    story.append(Paragraph(company.get("name", "Company"), h1))
    story.append(Paragraph(company.get("address") or "", small))
    story.append(Paragraph(f"{company.get('phone') or ''} • {company.get('email') or ''}", small))
    if company.get("gst_number"):
        story.append(Paragraph(f"GSTIN: {company.get('gst_number')}", small))
    story.append(Spacer(1, 12))

    info_data = [
        [Paragraph("INVOICE", ParagraphStyle("inv", fontSize=28, textColor=colors.HexColor("#0A0A0A"), fontName="Helvetica-Bold")),
         Paragraph(f"<b>{inv['invoice_number']}</b><br/><font size=8 color='#52525B'>Date: {inv['invoice_date']}<br/>Due: {inv.get('due_date') or '—'}</font>", normal)],
    ]
    t = Table(info_data, colWidths=[100 * mm, 70 * mm])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
    story.append(t)
    story.append(Spacer(1, 12))

    story.append(Paragraph("BILL TO", label))
    story.append(Paragraph(f"<b>{client.get('name', '')}</b><br/>{client.get('phone') or ''}<br/>{client.get('email') or ''}<br/>{client.get('address') or ''}", normal))
    story.append(Spacer(1, 14))

    # line items
    rows = [["Description", "Qty", "Rate", "Amount"]]
    for li in inv["line_items"]:
        rows.append([
            li.get("description", ""),
            f"{li.get('quantity', 0):g}",
            f"{company.get('currency', 'INR')} {li.get('rate', 0):,.2f}",
            f"{company.get('currency', 'INR')} {li.get('amount', 0):,.2f}",
        ])
    tbl = Table(rows, colWidths=[90 * mm, 20 * mm, 30 * mm, 30 * mm])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F3F4F6")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#0A0A0A")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("LINEBELOW", (0, 0), (-1, 0), 1, colors.HexColor("#E5E5E5")),
        ("LINEBELOW", (0, -1), (-1, -1), 0.5, colors.HexColor("#E5E5E5")),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E5E5")),
        ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F9FAFB")]),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 12))

    totals_data = [
        ["Subtotal", f"{company.get('currency', 'INR')} {inv['subtotal']:,.2f}"],
        ["Discount", f"- {company.get('currency', 'INR')} {inv['discount_amount']:,.2f}"],
        [f"Tax ({inv['tax_rate']}%)", f"{company.get('currency', 'INR')} {inv['tax_amount']:,.2f}"],
        ["Total", f"{company.get('currency', 'INR')} {inv['total_amount']:,.2f}"],
    ]
    tt = Table(totals_data, colWidths=[40 * mm, 40 * mm])
    tt.setStyle(TableStyle([
        ("ALIGN", (0, 0), (-1, -1), "RIGHT"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ("LINEABOVE", (0, -1), (-1, -1), 1, colors.HexColor("#0A0A0A")),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
    ]))
    # right align the totals box
    wrap = Table([[Paragraph("", normal), tt]], colWidths=[90 * mm, 80 * mm])
    story.append(wrap)

    if inv.get("notes"):
        story.append(Spacer(1, 16))
        story.append(Paragraph("NOTES", label))
        story.append(Paragraph(inv["notes"], normal))

    # Show event custom fields marked show_in_invoice
    if booking:
        cfs = await db.custom_fields.find({"company_id": user["company_id"], "event_type_id": booking.get("event_type_id"), "show_in_invoice": True, "deleted_at": None}).to_list(50)
        if cfs:
            story.append(Spacer(1, 14))
            story.append(Paragraph("EVENT DETAILS", label))
            cfv = booking.get("custom_field_values", {})
            for f in cfs:
                v = cfv.get(f["field_name"], "—")
                story.append(Paragraph(f"<b>{f['field_name']}:</b> {v}", normal))

    # Payment history
    pays = await db.payments.find({"invoice_id": invoice_id}).to_list(50)
    if pays:
        story.append(Spacer(1, 14))
        story.append(Paragraph("PAYMENT HISTORY", label))
        prows = [["Date", "Method", "Reference", "Amount"]]
        for p in pays:
            prows.append([p.get("payment_date", ""), p.get("payment_method", ""), p.get("payment_reference", "") or "—", f"{company.get('currency', 'INR')} {p.get('amount', 0):,.2f}"])
        prows.append(["", "", "Outstanding", f"{company.get('currency', 'INR')} {inv.get('amount_outstanding', 0):,.2f}"])
        ptbl = Table(prows, colWidths=[35*mm, 35*mm, 50*mm, 30*mm])
        ptbl.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),colors.HexColor("#F3F4F6")),("FONTSIZE",(0,0),(-1,-1),8),("BOX",(0,0),(-1,-1),0.5,colors.HexColor("#E5E5E5")),("FONTNAME",(0,-1),(-1,-1),"Helvetica-Bold"),("LINEABOVE",(0,-1),(-1,-1),0.5,colors.HexColor("#0A0A0A"))]))
        story.append(ptbl)

    if inv.get("terms_conditions"):
        story.append(Spacer(1, 14))
        story.append(Paragraph("TERMS & CONDITIONS", label))
        story.append(Paragraph(inv["terms_conditions"], small))

    if inv.get("payment_terms"):
        story.append(Spacer(1, 14))
        story.append(Paragraph("PAYMENT", label))
        story.append(Paragraph(inv["payment_terms"], normal))

    doc.build(story)
    buf.seek(0)
    # Merge with event type PDF template if any
    et = await db.event_types.find_one({"id": (booking or {}).get("event_type_id")}) if booking else None
    template_path = (et or {}).get("pdf_template_path")
    if template_path and Path(template_path).exists():
        try:
            writer = PdfWriter()
            for p in PdfReader(buf).pages: writer.add_page(p)
            for p in PdfReader(template_path).pages: writer.add_page(p)
            out = BytesIO(); writer.write(out); out.seek(0)
            return StreamingResponse(out, media_type="application/pdf", headers={"Content-Disposition": f'inline; filename="{inv["invoice_number"]}.pdf"'})
        except Exception as e:
            logger.warning(f"PDF merge failed: {e}")
            buf.seek(0)
    return StreamingResponse(buf, media_type="application/pdf", headers={"Content-Disposition": f'inline; filename="{inv["invoice_number"]}.pdf"'})


# ============================================================
# PAYMENTS
# ============================================================
@api.post("/payments")
async def record_payment(data: PaymentIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin", "manager"])
    inv = await db.invoices.find_one({"id": data.invoice_id, "company_id": user["company_id"]})
    if not inv:
        raise HTTPException(404, "Invoice not found")
    doc = {"id": new_id(), **data.model_dump(), "recorded_by": user["id"], "created_at": now_iso()}
    await db.payments.insert_one(doc)
    paid = float(inv.get("amount_paid", 0)) + float(data.amount)
    total = float(inv.get("total_amount", 0))
    outstanding = max(total - paid, 0)
    new_status = "paid" if paid >= total else "partial"
    await db.invoices.update_one({"id": data.invoice_id}, {"$set": {"amount_paid": paid, "amount_outstanding": outstanding, "payment_status": new_status, "last_payment_date": data.payment_date}})
    return strip_id(doc)


# ============================================================
# USERS / TEAM
# ============================================================
@api.get("/users")
async def list_users(user: dict = Depends(get_current_user)):
    items = await db.users.find({"company_id": user["company_id"]}, {"password_hash": 0}).to_list(200)
    return [strip_id(i) for i in items]


@api.post("/users")
async def invite_user(data: UserInviteIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    existing = await db.users.find_one({"email": data.email.lower()})
    if existing:
        raise HTTPException(400, "Email already used")
    doc = {
        "id": new_id(),
        "company_id": user["company_id"],
        "email": data.email.lower(),
        "password_hash": hash_password(data.password),
        "first_name": data.first_name,
        "last_name": data.last_name,
        "phone": data.phone,
        "role": data.role,
        "status": "active",
        "email_verified": True,
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    out = strip_id({**doc})
    out.pop("password_hash", None)
    return out


@api.put("/users/{user_id}")
async def update_user(user_id: str, data: UserInviteIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    updates = {k: v for k, v in data.model_dump().items() if k != "password"}
    await db.users.update_one({"id": user_id, "company_id": user["company_id"]}, {"$set": updates})
    doc = await db.users.find_one({"id": user_id}, {"password_hash": 0})
    return strip_id(doc)


@api.delete("/users/{user_id}")
async def delete_user(user_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    await db.users.update_one({"id": user_id, "company_id": user["company_id"]}, {"$set": {"status": "inactive"}})
    return {"ok": True}


# ============================================================
# PAYMENT OPTIONS & T&C
# ============================================================
@api.get("/payment-options")
async def list_payment_options(user: dict = Depends(get_current_user)):
    items = await db.payment_options.find({"company_id": user["company_id"], "deleted_at": None}).to_list(50)
    return [strip_id(i) for i in items]


@api.post("/payment-options")
async def create_payment_option(data: PaymentOptionIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    doc = {"id": new_id(), "company_id": user["company_id"], **data.model_dump(), "deleted_at": None, "created_at": now_iso()}
    await db.payment_options.insert_one(doc)
    return strip_id(doc)


@api.put("/payment-options/{po_id}")
async def update_payment_option(po_id: str, data: PaymentOptionIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    await db.payment_options.update_one({"id": po_id, "company_id": user["company_id"]}, {"$set": data.model_dump()})
    doc = await db.payment_options.find_one({"id": po_id})
    return strip_id(doc)


@api.delete("/payment-options/{po_id}")
async def delete_payment_option(po_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    await db.payment_options.update_one({"id": po_id, "company_id": user["company_id"]}, {"$set": {"deleted_at": now_iso()}})
    return {"ok": True}


@api.get("/terms")
async def get_terms(user: dict = Depends(get_current_user)):
    t = await db.terms.find_one({"company_id": user["company_id"], "deleted_at": None})
    return strip_id(t) if t else None


@api.put("/terms")
async def upsert_terms(data: TermsIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    existing = await db.terms.find_one({"company_id": user["company_id"], "deleted_at": None})
    if existing:
        await db.terms.update_one({"id": existing["id"]}, {"$set": {**data.model_dump(), "updated_at": now_iso()}})
        doc = await db.terms.find_one({"id": existing["id"]})
    else:
        doc = {"id": new_id(), "company_id": user["company_id"], **data.model_dump(), "deleted_at": None, "created_at": now_iso()}
        await db.terms.insert_one(doc)
    return strip_id(doc)


# ============================================================
# DASHBOARD & REPORTS
# ============================================================
@api.get("/dashboard/stats")
async def dashboard_stats(user: dict = Depends(get_current_user)):
    cid = user["company_id"]
    bookings = await db.bookings.find({"company_id": cid, "deleted_at": None}).to_list(2000)
    invoices = await db.invoices.find({"company_id": cid, "deleted_at": None}).to_list(2000)
    clients = await db.clients.count_documents({"company_id": cid, "deleted_at": None})

    today = datetime.now(timezone.utc).date()
    month_start = today.replace(day=1).isoformat()
    # month_end = first day of next month
    if today.month == 12:
        month_end_dt = today.replace(year=today.year + 1, month=1, day=1)
    else:
        month_end_dt = today.replace(month=today.month + 1, day=1)
    month_end = month_end_dt.isoformat()
    today_iso = today.isoformat()
    bookings_month = [b for b in bookings if (b.get("event_date") or "") >= month_start and (b.get("event_date") or "") < month_end]
    today_events = [b for b in bookings if (b.get("event_date") or "") == today_iso]
    revenue_month = sum(float(i.get("total_amount", 0)) for i in invoices if i.get("status") in ["approved", "sent", "paid"] and (i.get("invoice_date") or "") >= month_start)
    outstanding = sum(float(i.get("amount_outstanding", 0)) for i in invoices if i.get("payment_status") in ["unpaid", "partial"])
    pending_approvals = sum(1 for i in invoices if i.get("status") == "pending_approval")
    upcoming = [b for b in bookings if today_iso <= (b.get("event_date") or "") < month_end and b.get("status") in ["pending", "confirmed"]]
    upcoming.sort(key=lambda x: x.get("event_date", ""))
    upcoming = upcoming[:20]

    by_status: dict = {}
    for b in bookings:
        s = b.get("status", "pending")
        by_status[s] = by_status.get(s, 0) + 1

    # revenue chart - last 6 months
    from collections import defaultdict
    rev_by_month: dict = defaultdict(float)
    for inv in invoices:
        if inv.get("invoice_date") and inv.get("status") in ["approved", "sent", "paid"]:
            ym = inv["invoice_date"][:7]
            rev_by_month[ym] += float(inv.get("total_amount", 0))
    revenue_chart = [{"month": k, "revenue": round(v, 2)} for k, v in sorted(rev_by_month.items())][-6:]

    # by event type
    et_count: dict = defaultdict(int)
    for b in bookings:
        et_count[b.get("event_type_id", "")] += 1
    et_chart = []
    for etid, cnt in et_count.items():
        et = await db.event_types.find_one({"id": etid}, {"name": 1})
        if et:
            et_chart.append({"name": et.get("name"), "count": cnt})
    et_chart.sort(key=lambda x: -x["count"])

    async def enrich(lst):
        out = []
        for b in lst:
            strip_id(b)
            c = await db.clients.find_one({"id": b.get("client_id")}, {"name": 1, "phone": 1})
            et = await db.event_types.find_one({"id": b.get("event_type_id")}, {"name": 1, "icon": 1})
            b["client_name"] = c.get("name") if c else ""
            b["client_phone"] = c.get("phone") if c else ""
            b["event_type_name"] = et.get("name") if et else ""
            b["event_type_icon"] = et.get("icon", "") if et else ""
            out.append(b)
        return out

    return {
        "totals": {
            "bookings_month": len(bookings_month),
            "today_count": len(today_events),
            "revenue_month": round(revenue_month, 2),
            "pending_approvals": pending_approvals,
            "upcoming_count": len(upcoming),
            "clients": clients,
            "outstanding": round(outstanding, 2),
        },
        "by_status": by_status,
        "revenue_chart": revenue_chart,
        "event_type_chart": et_chart[:5],
        "today_events": await enrich(today_events),
        "upcoming": await enrich(upcoming),
    }


# ============================================================
# ACTIVITY & COMMUNICATION LOG
# ============================================================
@api.get("/activity")
async def activity_log(limit: int = 50, user: dict = Depends(get_current_user)):
    items = await db.activity_logs.find({"company_id": user["company_id"]}).sort("timestamp", -1).to_list(limit)
    out = []
    for i in items:
        strip_id(i)
        u = await db.users.find_one({"id": i.get("user_id")}, {"first_name": 1, "last_name": 1})
        i["user_name"] = f"{u.get('first_name', '')} {u.get('last_name', '')}".strip() if u else "Unknown"
        out.append(i)
    return out


@api.get("/communications")
async def list_communications(user: dict = Depends(get_current_user)):
    items = await db.communication_logs.find({"company_id": user["company_id"]}).sort("sent_at", -1).to_list(200)
    return [strip_id(i) for i in items]


# ============================================================
# SUPER ADMIN
# ============================================================
@api.get("/super-admin/companies")
async def list_all_companies(user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    items = await db.companies.find({}).to_list(500)
    out = []
    for c in items:
        strip_id(c)
        c["users_count"] = await db.users.count_documents({"company_id": c["id"]})
        c["bookings_count"] = await db.bookings.count_documents({"company_id": c["id"], "deleted_at": None})
        out.append(c)
    return out


@api.get("/super-admin/stats")
async def super_stats(user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    total_companies = await db.companies.count_documents({})
    active_companies = await db.companies.count_documents({"subscription_status": "active"})
    total_users = await db.users.count_documents({"role": {"$ne": "super_admin"}})
    total_bookings = await db.bookings.count_documents({"deleted_at": None})
    total_invoices = await db.invoices.count_documents({"deleted_at": None})
    revenue_pipeline = [{"$match": {"status": {"$in": ["approved", "sent", "paid"]}}}, {"$group": {"_id": None, "total": {"$sum": "$total_amount"}}}]
    rev_cursor = db.invoices.aggregate(revenue_pipeline)
    rev_total = 0
    async for r in rev_cursor:
        rev_total = r.get("total", 0)
    types = await db.company_types.find().to_list(200)
    by_type = []
    for t in types:
        cnt = await db.companies.count_documents({"company_type_id": t["id"]})
        by_type.append({"name": t["name"], "count": cnt})
    return {
        "total_companies": total_companies,
        "active_companies": active_companies,
        "total_users": total_users,
        "total_bookings": total_bookings,
        "total_invoices": total_invoices,
        "platform_revenue": round(rev_total, 2),
        "by_type": by_type,
    }


@api.post("/super-admin/companies/{company_id}/suspend")
async def suspend_company(company_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    await db.companies.update_one({"id": company_id}, {"$set": {"subscription_status": "suspended"}})
    return {"ok": True}


@api.post("/super-admin/companies/{company_id}/activate")
async def activate_company(company_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    await db.companies.update_one({"id": company_id}, {"$set": {"subscription_status": "active"}})
    return {"ok": True}


# ============================================================
# SEED DATA
# ============================================================
DEFAULT_COMPANY_TYPES = [
    "Decoration", "Catering", "DJ / Music", "Makeup / Beauty", "Videography",
    "Photography", "Event Planning", "Mehendi Artist", "Florist", "Coordinator", "Other"
]


async def seed():
    # ensure indexes
    await db.users.create_index("email", unique=True)
    await db.bookings.create_index([("company_id", 1), ("event_date", -1)])
    await db.invoices.create_index([("company_id", 1), ("invoice_number", 1)], unique=True)

    # seed default plans
    if await db.plans.count_documents({}) == 0:
        for p in [
            {"name": "Monthly", "duration_days": 30, "price": 999, "description": "Best for small studios", "is_active": True},
            {"name": "Quarterly", "duration_days": 90, "price": 2499, "description": "Save 17% — 3 months", "is_active": True},
            {"name": "Yearly", "duration_days": 365, "price": 8999, "description": "Save 25% — 12 months", "is_active": True},
        ]:
            await db.plans.insert_one({"id": new_id(), **p, "created_at": now_iso()})

    # company types
    if await db.company_types.count_documents({}) == 0:
        for i, name in enumerate(DEFAULT_COMPANY_TYPES):
            await db.company_types.insert_one({
                "id": new_id(),
                "name": name,
                "description": f"{name} business",
                "status": "active",
                "is_default": True,
                "display_order": i,
                "created_at": now_iso(),
            })

    # super admin
    sa_email = os.environ["ADMIN_EMAIL"].lower()
    sa = await db.users.find_one({"email": sa_email})
    if not sa:
        await db.users.insert_one({
            "id": new_id(),
            "company_id": None,
            "email": sa_email,
            "password_hash": hash_password(os.environ["ADMIN_PASSWORD"]),
            "first_name": "Super",
            "last_name": "Admin",
            "role": "super_admin",
            "status": "active",
            "email_verified": True,
            "created_at": now_iso(),
        })

    # demo company
    demo_email = "demo@bloomdecor.com"
    existing_demo = await db.users.find_one({"email": demo_email})
    if existing_demo:
        return
    ctypes = await db.company_types.find({}).to_list(50)
    deco_type = next((c for c in ctypes if c["name"] == "Decoration"), ctypes[0])
    company_id = new_id()
    await db.companies.insert_one({
        "id": company_id,
        "name": "Bloom Decor Co.",
        "email": demo_email,
        "phone": "+91 98765 43210",
        "address": "Plot 14, Anand Vihar, New Delhi, 110092",
        "gst_number": "07ABCDE1234F1Z5",
        "company_type_id": deco_type["id"],
        "timezone": "Asia/Kolkata",
        "currency": "INR",
        "tax_rate": 18.0,
        "invoice_prefix": "BD",
        "invoice_start_number": 1,
        "next_invoice_number": 4,
        "subscription_plan": "professional",
        "subscription_status": "active",
        "onboarding_complete": True,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    })

    admin_id = new_id()
    manager_id = new_id()
    employee_id = new_id()
    pwd = hash_password("Demo@123")
    await db.users.insert_many([
        {"id": admin_id, "company_id": company_id, "email": demo_email, "password_hash": pwd,
         "first_name": "Aarav", "last_name": "Sharma", "role": "admin", "status": "active",
         "email_verified": True, "created_at": now_iso()},
        {"id": manager_id, "company_id": company_id, "email": "manager@bloomdecor.com", "password_hash": pwd,
         "first_name": "Priya", "last_name": "Kapoor", "role": "manager", "status": "active",
         "email_verified": True, "created_at": now_iso()},
        {"id": employee_id, "company_id": company_id, "email": "employee@bloomdecor.com", "password_hash": pwd,
         "first_name": "Rohan", "last_name": "Mehta", "role": "employee", "status": "active",
         "email_verified": True, "created_at": now_iso()},
    ])

    # event types
    et_wedding = new_id()
    et_corp = new_id()
    et_birthday = new_id()
    for i, (eid, name, icon) in enumerate([
        (et_wedding, "Wedding Decoration", "💐"),
        (et_corp, "Corporate Decoration", "🏢"),
        (et_birthday, "Birthday Decoration", "🎂"),
    ]):
        await db.event_types.insert_one({
            "id": eid, "company_id": company_id, "name": name, "icon": icon,
            "description": "", "status": "active", "is_active": True,
            "display_order": i, "deleted_at": None, "created_at": now_iso(),
        })

    # custom fields
    cfs = [
        {"field_name": "Venue Name", "field_type": "text", "event_type_id": et_wedding, "required": True, "display_order": 1},
        {"field_name": "Venue Type", "field_type": "dropdown", "event_type_id": et_wedding,
         "options": ["Banquet", "Garden", "Hotel", "Outdoor", "Home"], "required": False, "display_order": 2},
        {"field_name": "Color Theme", "field_type": "text", "event_type_id": et_wedding, "required": False, "display_order": 3},
        {"field_name": "Guest Count", "field_type": "number", "event_type_id": et_wedding, "required": True, "display_order": 4},
        {"field_name": "Budget", "field_type": "number", "event_type_id": et_wedding, "required": False, "display_order": 5},
        {"field_name": "Special Requirements", "field_type": "textarea", "event_type_id": et_wedding, "required": False, "display_order": 6},
        {"field_name": "Birthday Person", "field_type": "text", "event_type_id": et_birthday, "required": True, "display_order": 1},
        {"field_name": "Age", "field_type": "number", "event_type_id": et_birthday, "required": False, "display_order": 2},
        {"field_name": "Theme", "field_type": "text", "event_type_id": et_birthday, "required": False, "display_order": 3},
    ]
    for cf in cfs:
        await db.custom_fields.insert_one({
            "id": new_id(), "company_id": company_id, "field_category": "event",
            "help_text": "", "default_value": "", "options": cf.get("options", []),
            "deleted_at": None, "created_at": now_iso(), **cf,
        })

    # clients
    c1 = new_id()
    c2 = new_id()
    c3 = new_id()
    await db.clients.insert_many([
        {"id": c1, "company_id": company_id, "name": "Neha & Arjun", "phone": "+91 98765 11111",
         "email": "neha@example.com", "address": "Connaught Place, Delhi", "city": "Delhi",
         "state": "DL", "pincode": "110001", "client_type": "couple", "notes": "Wedding 2026",
         "tags": ["VIP", "Wedding"], "custom_field_values": {}, "total_bookings": 1, "total_spent": 125000,
         "deleted_at": None, "created_at": now_iso()},
        {"id": c2, "company_id": company_id, "name": "Tech Innovate Pvt Ltd", "phone": "+91 99887 22222",
         "email": "events@techinnovate.com", "address": "Gurgaon Sector 44", "city": "Gurgaon",
         "state": "HR", "pincode": "122001", "client_type": "corporate", "notes": "Annual gala",
         "tags": ["Corporate"], "custom_field_values": {}, "total_bookings": 1, "total_spent": 85000,
         "deleted_at": None, "created_at": now_iso()},
        {"id": c3, "company_id": company_id, "name": "Riya Singh", "phone": "+91 98765 33333",
         "email": "riya@example.com", "address": "South Delhi", "city": "Delhi",
         "state": "DL", "pincode": "110049", "client_type": "individual", "notes": "Daughter's 5th birthday",
         "tags": ["Birthday"], "custom_field_values": {}, "total_bookings": 1, "total_spent": 22000,
         "deleted_at": None, "created_at": now_iso()},
    ])

    # bookings
    today = datetime.now(timezone.utc).date()
    b1 = new_id()
    b2 = new_id()
    b3 = new_id()
    await db.bookings.insert_many([
        {"id": b1, "company_id": company_id, "event_type_id": et_wedding, "client_id": c1,
         "assigned_employee_ids": [employee_id, manager_id], "event_date": (today + timedelta(days=14)).isoformat(),
         "start_time": "16:00", "end_time": "23:00", "location": "The Grand Ballroom, Delhi",
         "status": "confirmed", "custom_field_values": {"Venue Name": "The Grand Ballroom", "Venue Type": "Banquet", "Color Theme": "Blush & Gold", "Guest Count": 350, "Budget": 150000},
         "special_instructions": "Coordinate with florist team",
         "created_by": admin_id, "deleted_at": None, "created_at": now_iso(), "updated_at": now_iso()},
        {"id": b2, "company_id": company_id, "event_type_id": et_corp, "client_id": c2,
         "assigned_employee_ids": [manager_id], "event_date": (today + timedelta(days=7)).isoformat(),
         "start_time": "18:00", "end_time": "22:00", "location": "Leela Palace, Gurgaon",
         "status": "confirmed", "custom_field_values": {},
         "special_instructions": "Stage backdrop with company logo",
         "created_by": admin_id, "deleted_at": None, "created_at": now_iso(), "updated_at": now_iso()},
        {"id": b3, "company_id": company_id, "event_type_id": et_birthday, "client_id": c3,
         "assigned_employee_ids": [employee_id], "event_date": (today + timedelta(days=3)).isoformat(),
         "start_time": "17:00", "end_time": "20:00", "location": "Greater Kailash Residence",
         "status": "pending", "custom_field_values": {"Birthday Person": "Aanya", "Age": 5, "Theme": "Unicorn"},
         "special_instructions": "Balloon arch entrance",
         "created_by": manager_id, "deleted_at": None, "created_at": now_iso(), "updated_at": now_iso()},
    ])

    # invoices
    inv_items_1 = [
        {"description": "Wedding Decoration - Mandap & Stage", "quantity": 1, "rate": 80000, "amount": 80000},
        {"description": "Floral arrangements (Premium)", "quantity": 1, "rate": 35000, "amount": 35000},
        {"description": "Lighting & ambient setup", "quantity": 1, "rate": 10000, "amount": 10000},
    ]
    totals1 = calc_invoice_totals(inv_items_1, 0, 0, 18)
    await db.invoices.insert_one({
        "id": new_id(), "company_id": company_id, "booking_id": b1, "client_id": c1,
        "invoice_number": "BD-0001", "invoice_date": today.isoformat(),
        "due_date": (today + timedelta(days=7)).isoformat(),
        "status": "approved", "created_by": manager_id, "submitted_by": manager_id,
        "submitted_at": now_iso(), "approved_by": admin_id, "approved_at": now_iso(),
        "line_items": inv_items_1, "discount_amount": 0, "discount_percentage": 0,
        "subtotal": totals1["subtotal"], "subtotal_after_discount": totals1["subtotal_after_discount"],
        "tax_rate": 18, "tax_amount": totals1["tax_amount"], "total_amount": totals1["total_amount"],
        "payment_terms": "Bank Transfer: HDFC 123456789", "terms_conditions": "Advance 50% on booking, balance on event day. Cancellation 7 days prior for full refund.",
        "notes": "Thank you for choosing Bloom Decor.",
        "payment_status": "partial", "amount_paid": 75000, "amount_outstanding": totals1["total_amount"] - 75000,
        "current_version": 1, "sent_via": ["whatsapp"], "deleted_at": None,
        "created_at": now_iso(), "updated_at": now_iso(),
    })

    inv_items_2 = [
        {"description": "Corporate Event Decor Setup", "quantity": 1, "rate": 60000, "amount": 60000},
        {"description": "Stage Branding & Logo", "quantity": 1, "rate": 12000, "amount": 12000},
    ]
    totals2 = calc_invoice_totals(inv_items_2, 0, 5, 18)
    await db.invoices.insert_one({
        "id": new_id(), "company_id": company_id, "booking_id": b2, "client_id": c2,
        "invoice_number": "BD-0002", "invoice_date": today.isoformat(),
        "due_date": (today + timedelta(days=5)).isoformat(),
        "status": "pending_approval", "created_by": manager_id, "submitted_by": manager_id,
        "submitted_at": now_iso(),
        "line_items": inv_items_2, "discount_amount": totals2["discount_amount"], "discount_percentage": 5,
        "subtotal": totals2["subtotal"], "subtotal_after_discount": totals2["subtotal_after_discount"],
        "tax_rate": 18, "tax_amount": totals2["tax_amount"], "total_amount": totals2["total_amount"],
        "payment_terms": "Bank Transfer", "terms_conditions": "",
        "notes": "Pre-event advance 50%.",
        "payment_status": "unpaid", "amount_paid": 0, "amount_outstanding": totals2["total_amount"],
        "current_version": 1, "sent_via": [], "deleted_at": None,
        "created_at": now_iso(), "updated_at": now_iso(),
    })

    inv_items_3 = [
        {"description": "Unicorn Theme Birthday Decor", "quantity": 1, "rate": 18000, "amount": 18000},
        {"description": "Balloon Arch & Backdrop", "quantity": 1, "rate": 4000, "amount": 4000},
    ]
    totals3 = calc_invoice_totals(inv_items_3, 0, 0, 0)
    await db.invoices.insert_one({
        "id": new_id(), "company_id": company_id, "booking_id": b3, "client_id": c3,
        "invoice_number": "BD-0003", "invoice_date": today.isoformat(),
        "status": "draft", "created_by": manager_id,
        "line_items": inv_items_3, "discount_amount": 0, "discount_percentage": 0,
        "subtotal": totals3["subtotal"], "subtotal_after_discount": totals3["subtotal_after_discount"],
        "tax_rate": 0, "tax_amount": 0, "total_amount": totals3["total_amount"],
        "payment_terms": "Cash on event day",
        "notes": "", "terms_conditions": "",
        "payment_status": "unpaid", "amount_paid": 0, "amount_outstanding": totals3["total_amount"],
        "current_version": 1, "sent_via": [], "deleted_at": None,
        "created_at": now_iso(), "updated_at": now_iso(),
    })

    # payment options
    await db.payment_options.insert_many([
        {"id": new_id(), "company_id": company_id, "payment_method": "bank_transfer",
         "display_name": "Direct Bank Deposit", "account_details": "HDFC Bank\nAcc: 123456789\nIFSC: HDFC0000123",
         "instructions": "Share screenshot after deposit.", "show_on_invoice": True, "is_default": True,
         "is_enabled": True, "deleted_at": None, "created_at": now_iso()},
        {"id": new_id(), "company_id": company_id, "payment_method": "digital",
         "display_name": "UPI", "account_details": "bloomdecor@hdfcbank",
         "instructions": "Scan QR or use UPI ID.", "show_on_invoice": True, "is_default": False,
         "is_enabled": True, "deleted_at": None, "created_at": now_iso()},
    ])

    # terms
    await db.terms.insert_one({
        "id": new_id(), "company_id": company_id,
        "content": "1. 50% advance on confirmation, balance on event day.\n2. Cancellation within 7 days of event: 50% refund.\n3. Damage to props will be charged extra.\n4. Setup time 4 hours prior to event.",
        "show_on_invoice": True, "deleted_at": None, "created_at": now_iso(),
    })

    if await db.plans.count_documents({}) == 0:
        await db.plans.insert_many([
            {"id": new_id(), "name": "Monthly", "duration_days": 30, "price": 999, "description": "Billed monthly", "is_active": True, "created_at": now_iso()},
            {"id": new_id(), "name": "Quarterly", "duration_days": 90, "price": 2499, "description": "Save ~17%", "is_active": True, "created_at": now_iso()},
            {"id": new_id(), "name": "Yearly", "duration_days": 365, "price": 8999, "description": "Save ~25%", "is_active": True, "created_at": now_iso()},
        ])
    logger.info("✓ Seed data created")



from fastapi import UploadFile, File
from pypdf import PdfReader, PdfWriter
UPLOAD_DIR = ROOT_DIR / "uploads" / "event_type_pdfs"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

class PlanIn(BaseModel):
    name: str
    duration_days: int
    price: float
    description: Optional[str] = ""
    is_active: bool = True

class PlatformSettingsIn(BaseModel):
    razorpay_key_id: Optional[str] = None
    razorpay_key_secret: Optional[str] = None
    razorpay_webhook_secret: Optional[str] = None
    razorpay_mode: Optional[str] = "test"

@api.get("/plans")
async def list_plans(user: dict = Depends(get_current_user)):
    items = await db.plans.find({"is_active": True}).sort("duration_days", 1).to_list(50)
    return [strip_id(p) for p in items]

@api.post("/super-admin/plans")
async def create_plan(data: PlanIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    doc = {"id": new_id(), **data.model_dump(), "created_at": now_iso()}
    await db.plans.insert_one(doc)
    return strip_id(doc)

@api.put("/super-admin/plans/{plan_id}")
async def update_plan(plan_id: str, data: PlanIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    await db.plans.update_one({"id": plan_id}, {"$set": data.model_dump()})
    return {"ok": True}

@api.delete("/super-admin/plans/{plan_id}")
async def delete_plan(plan_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    await db.plans.update_one({"id": plan_id}, {"$set": {"is_active": False}})
    return {"ok": True}

@api.get("/super-admin/platform-settings")
async def get_platform_settings(user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    s = await db.platform_settings.find_one({"id": "global"})
    if not s: return {"razorpay_mode": "test"}
    s = strip_id(s)
    if s.get("razorpay_key_secret"): s["razorpay_key_secret"] = "***" + s["razorpay_key_secret"][-4:]
    return s

@api.put("/super-admin/platform-settings")
async def update_platform_settings(data: PlatformSettingsIn, user: dict = Depends(get_current_user)):
    await require_role(user, ["super_admin"])
    updates = {k: v for k, v in data.model_dump().items() if v is not None and v != ""}
    updates["updated_at"] = now_iso()
    await db.platform_settings.update_one({"id": "global"}, {"$set": updates, "$setOnInsert": {"id": "global"}}, upsert=True)
    return {"ok": True}

@api.post("/subscription/checkout")
async def subscription_checkout(payload: dict, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    plan_id = payload.get("plan_id")
    plan = await db.plans.find_one({"id": plan_id, "is_active": True})
    if not plan: raise HTTPException(404, "Plan not found")
    settings = await db.platform_settings.find_one({"id": "global"}) or {}
    if not settings.get("razorpay_key_id"):
        raise HTTPException(503, "Razorpay not configured by platform admin yet.")
    order_id = f"order_{new_id()[:12]}"
    await db.subscription_orders.insert_one({
        "id": new_id(), "company_id": user["company_id"], "plan_id": plan_id,
        "order_id": order_id, "amount": plan["price"], "status": "created",
        "duration_days": plan["duration_days"], "created_at": now_iso(),
    })
    return {"order_id": order_id, "amount": plan["price"], "key_id": settings["razorpay_key_id"], "plan_name": plan["name"]}

@api.post("/event-types/{etype_id}/pdf")
async def upload_event_type_pdf(etype_id: str, file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    et = await db.event_types.find_one({"id": etype_id, "company_id": user["company_id"]})
    if not et: raise HTTPException(404, "Event type not found")
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Only PDF files allowed")
    path = UPLOAD_DIR / f"{etype_id}.pdf"
    content = await file.read()
    if len(content) > 10 * 1024 * 1024: raise HTTPException(400, "Max 10MB")
    path.write_bytes(content)
    await db.event_types.update_one({"id": etype_id}, {"$set": {"pdf_template_path": str(path), "pdf_template_name": file.filename}})
    return {"ok": True, "filename": file.filename}

@api.delete("/event-types/{etype_id}/pdf")
async def delete_event_type_pdf(etype_id: str, user: dict = Depends(get_current_user)):
    await require_role(user, ["admin"])
    et = await db.event_types.find_one({"id": etype_id, "company_id": user["company_id"]})
    if not et: raise HTTPException(404, "Not found")
    pth = et.get("pdf_template_path")
    if pth and Path(pth).exists(): Path(pth).unlink()
    await db.event_types.update_one({"id": etype_id}, {"$unset": {"pdf_template_path": "", "pdf_template_name": ""}})
    return {"ok": True}


# Mount router & middleware
app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_origin_regex=".*",
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    await seed()


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
