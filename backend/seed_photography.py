"""Photography demo seed — run with: python /app/backend/seed_photography.py"""
import asyncio
import os
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

from motor.motor_asyncio import AsyncIOMotorClient
from server import (
    db, new_id, now_iso, hash_password, calc_invoice_totals,
)

EVENT_TYPES = [
    ("Wedding", "💒", 0.40, (80000, 250000)),
    ("Engagement", "💍", 0.12, (30000, 60000)),
    ("Pre-Wedding Shoot", "📸", 0.15, (25000, 50000)),
    ("Wedding + Pre-Wedding", "💕", 0.10, (110000, 290000)),
    ("Baby Shower", "👶", 0.08, (18000, 35000)),
    ("Birthday", "🎂", 0.10, (15000, 30000)),
    ("Corporate Event", "🏢", 0.05, (40000, 80000)),
]

CITIES = ["Mumbai", "Pune", "Bangalore", "Delhi", "Hyderabad", "Chennai", "Jaipur", "Goa"]
VENUES = ["Taj Palace", "Leela Convention", "ITC Grand", "Marriott Hotel", "Banyan Tree Resort", "JW Marriott", "Beachfront Villa", "Heritage Haveli"]
FIRST_NAMES = ["Aarav","Vivaan","Aditya","Vihaan","Arjun","Sai","Reyansh","Krishna","Ishaan","Rohan","Aanya","Saanvi","Aaradhya","Ananya","Diya","Pari","Myra","Anika","Riya","Ira"]
LAST_NAMES = ["Sharma","Patel","Reddy","Kumar","Singh","Mehta","Joshi","Iyer","Nair","Bose","Khanna","Kapoor","Gupta","Verma","Shah","Agarwal"]


async def run():
    if await db.users.find_one({"email": "admin@lenscraft.com"}):
        print("LensCraft already seeded. Skipping.")
        return

    company_id = new_id()
    await db.companies.insert_one({
        "id": company_id, "name": "LensCraft Studios", "email": "admin@lenscraft.com",
        "phone": "+91 98201 11111", "address": "Studio 7, Bandra West, Mumbai 400050",
        "gst_number": "27ABCDE9999H1Z2", "company_type_id": "",
        "timezone": "Asia/Kolkata", "currency": "INR", "tax_rate": 18.0,
        "invoice_prefix": "LC", "invoice_start_number": 1, "next_invoice_number": 1,
        "subscription_plan": "professional", "subscription_status": "active",
        "onboarding_complete": True, "created_at": now_iso(), "updated_at": now_iso(),
    })

    pwd = hash_password("Demo@123")
    admin_id = new_id(); manager_id = new_id(); emp1_id = new_id(); emp2_id = new_id()
    await db.users.insert_many([
        {"id": admin_id, "company_id": company_id, "email": "admin@lenscraft.com", "password_hash": pwd, "first_name": "Karan", "last_name": "Malhotra", "role": "admin", "status": "active", "email_verified": True, "created_at": now_iso()},
        {"id": manager_id, "company_id": company_id, "email": "manager@lenscraft.com", "password_hash": pwd, "first_name": "Sneha", "last_name": "Rao", "role": "manager", "status": "active", "email_verified": True, "created_at": now_iso()},
        {"id": emp1_id, "company_id": company_id, "email": "rahul@lenscraft.com", "password_hash": pwd, "first_name": "Rahul", "last_name": "Iyer", "role": "employee", "status": "active", "email_verified": True, "created_at": now_iso()},
        {"id": emp2_id, "company_id": company_id, "email": "priya@lenscraft.com", "password_hash": pwd, "first_name": "Priya", "last_name": "Nair", "role": "employee", "status": "active", "email_verified": True, "created_at": now_iso()},
    ])
    employees = [emp1_id, emp2_id, manager_id]

    et_ids = {}
    for i, (name, icon, _, _) in enumerate(EVENT_TYPES):
        eid = new_id(); et_ids[name] = eid
        await db.event_types.insert_one({"id": eid, "company_id": company_id, "name": name, "icon": icon, "description": "", "status": "active", "is_active": True, "display_order": i, "deleted_at": None, "created_at": now_iso()})

    # Clients pool
    client_ids = []
    for _ in range(80):
        cid = new_id(); client_ids.append(cid)
        await db.clients.insert_one({
            "id": cid, "company_id": company_id,
            "name": f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}",
            "phone": f"+91 9{random.randint(1000000000, 9999999999)}",
            "email": f"client{random.randint(100,999)}@example.com",
            "address": random.choice(VENUES), "city": random.choice(CITIES),
            "state": "MH", "pincode": str(random.randint(400000, 411000)),
            "client_type": "individual", "notes": "", "tags": [],
            "custom_field_values": {}, "total_bookings": 0, "total_spent": 0,
            "deleted_at": None, "created_at": now_iso(),
        })

    # Generate ~110 bookings across 14 months centered on today
    today = datetime.now(timezone.utc).date()
    start_date = today - timedelta(days=300)
    end_date = today + timedelta(days=120)

    et_weights = [(name, w, price) for (name, _, w, price) in EVENT_TYPES]
    total_target = 110
    bookings = []
    inv_counter = 1

    for _ in range(total_target):
        # Pick event type by weight
        r = random.random(); cum = 0; chosen = et_weights[0]
        for et in et_weights:
            cum += et[1]
            if r <= cum: chosen = et; break
        et_name, _, (pmin, pmax) = chosen
        et_id = et_ids[et_name]

        # Random date — bias toward weekends
        delta = random.randint(0, (end_date - start_date).days)
        ev_date = start_date + timedelta(days=delta)
        if ev_date.weekday() < 4 and random.random() < 0.6:
            ev_date += timedelta(days=random.randint(2, 5))
        if ev_date > end_date: ev_date = end_date

        # Status mix
        if ev_date < today:
            s = random.choices(["completed", "cancelled"], weights=[0.92, 0.08])[0]
        else:
            s = random.choices(["confirmed", "pending", "cancelled"], weights=[0.75, 0.20, 0.05])[0]

        client_id = random.choice(client_ids)
        booking_id = new_id()
        bookings.append(booking_id)
        await db.bookings.insert_one({
            "id": booking_id, "company_id": company_id, "event_type_id": et_id, "client_id": client_id,
            "assigned_employee_ids": random.sample(employees, k=random.randint(1, 2)),
            "event_date": ev_date.isoformat(), "start_time": f"{random.randint(9, 18):02d}:00",
            "end_time": f"{random.randint(19, 23):02d}:00",
            "location": f"{random.choice(VENUES)}, {random.choice(CITIES)}",
            "status": s, "custom_field_values": {}, "special_instructions": "",
            "created_by": admin_id, "deleted_at": None, "created_at": now_iso(), "updated_at": now_iso(),
        })
        await db.clients.update_one({"id": client_id}, {"$inc": {"total_bookings": 1}, "$set": {"last_booking_date": ev_date.isoformat()}})

        # Invoice for non-cancelled bookings
        if s != "cancelled":
            amount = random.randint(pmin, pmax)
            line_items = [
                {"description": f"{et_name} - Full Day Coverage", "quantity": 1, "rate": int(amount * 0.7), "amount": int(amount * 0.7)},
                {"description": "Edited Photos + Album", "quantity": 1, "rate": int(amount * 0.3), "amount": int(amount * 0.3)},
            ]
            totals = calc_invoice_totals(line_items, 0, 0, 18)
            # payment distribution
            pay_r = random.random()
            if pay_r < 0.70: paid = totals["total_amount"]; pstatus = "paid"; istatus = "sent"
            elif pay_r < 0.90: paid = totals["total_amount"] * random.choice([0.25, 0.5, 0.75]); pstatus = "partial"; istatus = "sent"
            else: paid = 0; pstatus = "unpaid"; istatus = random.choice(["approved", "sent"])
            if s == "pending": istatus = random.choice(["draft", "pending_approval"]); paid = 0; pstatus = "unpaid"

            await db.invoices.insert_one({
                "id": new_id(), "company_id": company_id, "booking_id": booking_id, "client_id": client_id,
                "invoice_number": f"LC-{str(inv_counter).zfill(4)}", "invoice_date": ev_date.isoformat(),
                "due_date": (ev_date + timedelta(days=7)).isoformat(),
                "status": istatus, "created_by": manager_id, "submitted_by": manager_id,
                "submitted_at": now_iso(), "approved_by": admin_id if istatus != "draft" else None,
                "approved_at": now_iso() if istatus != "draft" else None,
                "line_items": line_items, "discount_amount": 0, "discount_percentage": 0,
                "subtotal": totals["subtotal"], "subtotal_after_discount": totals["subtotal_after_discount"],
                "tax_rate": 18, "tax_amount": totals["tax_amount"], "total_amount": totals["total_amount"],
                "payment_terms": "Bank transfer / UPI", "terms_conditions": "50% advance, balance on delivery.",
                "notes": "", "payment_status": pstatus, "amount_paid": round(paid, 2),
                "amount_outstanding": round(totals["total_amount"] - paid, 2),
                "last_payment_date": ev_date.isoformat() if paid > 0 else None,
                "current_version": 1, "sent_via": [], "deleted_at": None,
                "created_at": now_iso(), "updated_at": now_iso(),
            })
            inv_counter += 1

    await db.companies.update_one({"id": company_id}, {"$set": {"next_invoice_number": inv_counter}})
    print(f"✓ LensCraft Studios seeded: {total_target} bookings, ~{inv_counter-1} invoices")
    print("Login: admin@lenscraft.com / Demo@123")


if __name__ == "__main__":
    asyncio.run(run())
