# Event Service Manager — PRD

## Original problem statement
Multi-tenant SaaS Event Service Manager (full spec): companies (decorators/caterers/DJs/etc.) manage bookings, clients, invoices with approval workflow, custom fields per event-type, team users with roles, payment options, T&C, communication logs, super-admin tenant management.

## Architecture
- **Backend:** FastAPI + Motor (MongoDB), JWT auth (Bearer + httpOnly cookie), bcrypt passwords, ReportLab for invoice PDFs. Multi-tenant via `company_id` on every collection.
- **Frontend:** React 19 + React Router + Tailwind + shadcn/ui + Recharts. Swiss/high-contrast design (Linear/Stripe inspired), Manrope + JetBrains Mono.
- **Routes:** `/`, `/login`, `/register`, `/onboarding`, `/admin/super`, `/app/*` (Dashboard, Bookings, Bookings List+Calendar, Clients, Invoices, Activity, Settings).

## Implemented (Feb 2026)
- JWT auth (register/login/logout/me) with bcrypt
- 5-step onboarding wizard
- Multi-tenant data isolation
- Company profile + settings (Tabs: Company / Event Types / Custom Fields / Team / Payment options / Terms)
- Event Types CRUD (per company)
- Custom Fields CRUD (event-type-scoped or client-scoped)
- Clients CRUD with edit dialog
- Bookings CRUD with **List + Calendar views**, custom fields rendering by event-type
- Invoices: create/edit/delete, line items, discount %, tax, draft → pending → approved/rejected/changes_requested workflow
- Invoice PDF (branded, ReportLab)
- Invoice send (WhatsApp/Email — logged in communication_logs)
- Payment recording (partial/full)
- Team management with role-change dropdown
- Payment options & T&C config
- **Dashboard:** Today's events, This month bookings count, Revenue month, Pending approvals, Outstanding, Revenue trend (6mo), Top event types, Upcoming this month (max 20)
- Activity log (audit trail on all key actions)
- Super admin: platform stats, companies list, suspend/activate
- Seed data: 1 company (Bloom Decor Co.), 3 users (admin/manager/employee), 3 event types, 9 custom fields, 3 clients, 3 bookings, 3 invoices

## Test Credentials
See `/app/memory/test_credentials.md`

## Backlog (P1/P2)
- WhatsApp/Email actual integration (Twilio/Resend) — currently logged only
- Invoice revision history UI (data exists, no UI yet)
- Reports module (revenue/booking/client/employee/financial/cancellation export)
- Custom company-type creation by super-admin UI
- Subscription billing & plan management
- Recurring bookings
- Real-time employee availability conflict detection
- Per-event-type T&C
- Invoice template selection (3 templates)
- Forgot password flow UI

## Next actions
1. Wire WhatsApp (Twilio) + Email (Resend) once API keys provided
2. Add Reports page with CSV/PDF export
3. Build Super Admin > Company Types management UI
