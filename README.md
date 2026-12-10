# HRMS Attendance Frontend

A React + TypeScript + Vite single-page app covering the Attendance module's
employee self-service (ESS) and HR/Admin screens, talking to the existing
Spring Boot backend over its REST API.

## What's covered

**Home** (`/`): a landing dashboard — today's clock status with quick clock
in/out, leave balance at a glance, upcoming holidays, and (for MANAGER/
HR_ADMIN) a pending-approvals summary linking straight into each MSS queue.
Replaces the old behavior of just redirecting straight to Attendance.

**Employee self-service** (`/ess/*`): clock in/out, breaks, today's shift,
attendance history; apply for leave, view balance and history; work-from-home
requests (with optional asset tagging); attendance regularization requests;
overtime requests.

**Manager self-service** (`/mss/*`, MANAGER and HR_ADMIN roles only):
approve/reject pending leave, WFH, regularization, and overtime requests
from direct reports (or company-wide, for an `approval.override` holder
such as HR_ADMIN) — plus a leave decision history for the team.

**Admin** (`/admin/*`, HR_ADMIN only): attendance exceptions drill-down and
on-demand sweep re-run; holiday calendar CRUD; leave type CRUD; manual leave
balance correction; shift CRUD; shift assignment/reassignment; WFH
asset-request fulfillment queue; attendance device registry.

## Nav / route visibility by role

The sidebar and routing both key off the signed-in account's `roles`
(`GET /api/ess/profile/me`), matching what each role's `mss.access` /
`admin.access` permission actually lets them reach server-side (see
`SecurityConfig` and `V2__seed_rbac_catalog.sql`):

- **EMPLOYEE** — My Attendance only.
- **MANAGER** — My Attendance + My Team (MSS approvals).
- **HR_ADMIN** — all three sections, since HR_ADMIN holds every permission
  including `approval.override`.

This is client-side convenience (`RoleRoute`), not the real security
boundary — the backend's own permission checks are what actually enforce
this; a route a role can't reach also can't be reached by typing the URL
directly, since the API call behind it would 403 regardless.

## Recent improvements

- Sidebar shows a live pending-approval count badge next to each My Team
  link (`usePendingApprovalCounts` — shared by the sidebar and the Home
  dashboard's approvals card).
- Reject (MSS) and Cancel (ESS) actions now ask for confirmation first —
  cheap insurance against a misclick on something that affects someone
  else's request.
- Leave and WFH apply forms reject an end date before the start date
  client-side, instead of waiting on a round trip to the backend to find out.
- Overtime request now offers a dropdown of your last 30 days' attendance
  records (date + status) instead of requiring you to already know the
  numeric attendance record ID — manual ID entry is still there as a
  fallback for anything older than that window.
- Added `GET /api/ess/holidays` (`EssHolidayController`, backend) so any
  ess.access holder — not just HR_ADMIN — can read the holiday calendar;
  needed for the Home dashboard's upcoming-holidays card, and mirrors the
  same gap `EssLeaveTypeController` closed earlier for leave types.
- Pending-approval queues (My Team pages) show a loading state on first
  fetch instead of a blank table flash.

## No raw IDs in the UI

Every place that used to require typing or reading a numeric database id
(employee ID, location ID, attendance record ID, asset/category IDs) now
uses a searchable dropdown instead — `SearchSelect` (single pick) or
`MultiSearchSelect` (multiple picks), both in `src/components/`. Type to
filter by name/code, click or Enter to pick; the id travels along
invisibly as the option's `value`. These fetch their option lists from
`api/employees.ts`, `api/locations.ts`, and `api/assets.ts` (the latter two
new this round; `api/employees.ts` fetches one large page once since the
admin employee list endpoint has no server-side search param yet — fine at
this app's scale, revisit if the employee list gets into the thousands).

## Setup

```bash
npm install
cp .env.example .env.local   # adjust VITE_API_BASE_URL if the backend isn't on :8080
npm run dev
```

The backend must already be running (see the repo root README) with CORS
configured to allow this dev server's origin — check
`hrms.cors-allowed-origins` / `HRMS_CORS_ALLOWED_ORIGINS` in
`application.yml` / `application-dev.yml` includes `http://localhost:5173`.

## Auth

Logs in against `POST /api/public/login` (email + password, optional TOTP
code), stores the returned bearer token in `localStorage`, and attaches it as
`Authorization: Bearer <token>` on every request. A 401 anywhere clears the
stored token and returns to the login screen.

See "Nav / route visibility by role" above for which sections each role
sees — beyond that client-side gating, this app doesn't try to duplicate the
backend's authorization logic; it shows a clear "you don't have permission"
message if an API call comes back 403 for any other reason.
