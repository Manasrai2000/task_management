# Task Management Platform — Implementation Checkpoints & Step-by-Step Roadmap

Derived directly from [Task Management App Product Documentation.md](Task%20Management%20App%20Product%20Documentation.md) and aligned with the current codebase (`backend/`, `admin-panel/`, `mobile-app/`).

> **Legend:** `[x]` Implemented & verified · `[ ]` Pending implementation

---

## Summary Progress Tracker

| Phase | Milestone | Spec Reference | Status |
| --- | --- | --- | --- |
| **Phase 0** | Workspace, Design System & Tooling | Architecture | `[x]` Done |
| **Phase 1** | Auth, JWT + Refresh Tokens & RBAC Roles | Sec 2, 3.1, 3.2, FAQ #8 | `[x]` Done |
| **Phase 2** | Companies, Rules/Settings, Members & Org Mind Map | Sec 3.1–3.5, FAQ #1, #5 | `[x]` Done |
| **Phase 3** | Projects, Multiple Project Owners & Members | Sec 3.4, FAQ #3 | `[x]` Done |
| **Phase 4** | Tasks, Sub-tasks, Deadlines, Extensions, Blocking & Project Dashboard | Sec 4.1–4.4, 6, 7.3, FAQ #2, #7 | `[x]` Done |
| **Phase 5** | Delay Reasons & Manager/Admin Review Queue | Sec 3.5, 4.5 | `[x]` Done |
| **Phase 6** | Analytics, Overdue Report & Employee Ranking Leaderboard | Sec 5, 6.4, FAQ #1, #4, #5 | `[x]` Done |
| **Phase 7** | Personal Dashboard & Calendar View | Sec 7.1, 7.2, FAQ #7 | `[x]` Done |
| **Phase 8** | In-App Notifications & Daily Task Summary Job | Sec 8, FAQ #6 | `[x]` Done |
| **Phase 9** | Super Admin Platform Tools & Production Hardening | Platform & Security | `[x]` Done |
| **Phase 10** | Mobile Experience (Responsive Web + PWA in `admin-panel/`) | Sec 7, 8, FAQ #8 | `[x]` Done |
| **Phase 11** | Future Enhancements (V2 Backlog) | Sec 12 | `[x]` Done |

---

## Phase 0 — Workspace, Design System & Tooling `[x]`

- [x] Separate monorepo workspace into `backend/`, `admin-panel/`, and `mobile-app/`
- [x] Configure Docker Compose (`postgres:16-alpine`, `redis:7-alpine`) and `.env.example` in `backend/`
- [x] Configure Swagger OpenAPI documentation at `/docs` & `/docs-json` with `JWT-auth` bearer scheme
- [x] Setup Next.js App Router + compact shadcn/ui light theme (`#0158ff` primary) in `admin-panel/`
- [x] Setup centralized Design System tokens (`src/config/design-system.ts` + `globals.css`) and live `/design-system` control page
- [x] Implement Boot Splash Screen, top `2px` Linear Progress Loader, app logo (`/logo.png`), and password eye toggle (`PasswordInput`)

**Checkpoint Gate:** `backend` compiles & passes tests; `admin-panel` passes `tsc --noEmit` & `eslint` with zero errors.

---

## Phase 1 — Authentication, Multi-Tenancy & RBAC Roles `[x]`

*Spec Coverage: Sec 2 (Roles & Permissions), Sec 3.1–3.2 (Multi-Company Admins), FAQ #8*

- [x] Decouple global `User` identity from per-company `CompanyMembership` in Prisma (`schema.prisma`)
- [x] `POST /api/v1/auth/login` returning `accessToken`, rotating `refreshToken`, and full `user` profile (`activeCompany`, `memberships`, `capabilities`, `manager`)
- [x] `POST /api/v1/auth/refresh` with SHA-256 token hashing, family rotation, and reuse detection
- [x] `POST /api/v1/auth/logout`, `POST /api/v1/auth/logout-all`, `GET /api/v1/auth/me`, `POST /api/v1/auth/change-password`
- [x] `POST /api/v1/auth/switch-company` supporting multi-company Admins and Super Admins
- [x] Global `JwtAuthGuard` and multi-tenant `RolesGuard` (`x-company-id` / `:companyId` scoping + Super Admin override)
- [x] `GET /api/v1/roles/permissions-matrix` exposing capability matrix
- [x] Admin Panel `/login`, `/roles`, `/settings`, topbar `CompanySwitcher`, and single-flight `401` refresh interceptor

**Checkpoint Gate:** Unit & E2E tests verify login profile, refresh rotation, reuse revocation, and cross-company isolation.

---

## Phase 2 — Organization Structure, Company Rules & Reporting Lines `[x]`

*Spec Coverage: Sec 3.1–3.5, FAQ #1, #5*

- [x] Super Admin Company CRUD (`POST /companies`, `GET /companies`, `GET /companies/:id`, `PATCH /companies/:id`)
- [x] Super Admin Assign Company Admin (`POST /companies/:id/admins`)
- [x] Company Settings API (`GET / PATCH /companies/:id/settings`) for `earlyCompletionHours`, score weights, `minTasksForRanking`, `allowProjectOwnersCreateProjects`, timezone, and digest hour
- [x] Company Membership management (`POST / GET /companies/:id/members`, `PATCH .../role` [Super Admin only], `PATCH .../manager`, `PATCH .../status`)
- [x] Automatic deactivation rules: blocks company login for deactivated memberships while preserving historical records; clears direct reports' `managerMembershipId` to fall back to Company Admin (Sec 3.5)
- [x] Admin Panel `/companies` (create, edit, toggle status, assign admin, rules shortcut), `/company-settings`, `/members`, and interactive `/org-map` (Role & Reporting Mind Map)

**Checkpoint Gate:** Super Admin can onboard a company, assign admins/employees, configure scoring rules, and visualize the reporting hierarchy in `/org-map`.

---

## Phase 3 — Projects, Multiple Owners & Project Memberships `[x]`

*Spec Coverage: Sec 3.4, FAQ #3*

- [x] Prisma models `Project`, `ProjectOwner` (M:N), and `ProjectMember` (M:N)
- [x] `POST / GET / PATCH /companies/:companyId/projects` with configurable `allowProjectOwnersCreateProjects` enforcement
- [x] `PUT /companies/:companyId/projects/:projectId/owners` supporting multiple owners (auto-syncing owners into `ProjectMember`)
- [x] `POST .../members` & `DELETE .../members/:membershipId` (prevents removing the sole Project Owner)
- [x] Admin Panel `/projects` UI with search, status filters, multi-owner badges, and team assignment modals

**Checkpoint Gate:** Multiple Project Owners and Project Members are enforced; E2E test verifies owner-creation rule toggle.

---

## Phase 4 — Tasks, Sub-tasks, Extensions, Blocking & Project Dashboard `[x]`

*Spec Coverage: Sec 4.1–4.4, Sec 6, Sec 7.3, FAQ #2, #7*

- [x] Prisma models `Task`, `TaskExtension`, `TaskBlock`, and `TaskComment`
- [x] Task & sub-task creation (`POST /companies/:companyId/tasks`) enforcing project membership and `subtask.deadline <= parent.currentDeadline`
- [x] Exact status machine (`UNASSIGNED`, `IN_PROGRESS`, `COMPLETED`, `DELAYED`) + orthogonal `isBlocked` flag
- [x] Automatic `IN_PROGRESS -> DELAYED` sweeper (`TasksService` 60s interval + read-time sync) setting immutable `wasDelayed: true`
- [x] Task completion (`POST .../complete`) blocking parent completion if any sub-task is incomplete and preserving `wasDelayed`
- [x] Deadline extensions (`POST .../extensions`) restricted to Task Creator, Project Owner, Company Admin, or Super Admin (FAQ #2)
- [x] Block & Unblock (`POST .../block`, `POST .../unblock`) with mandatory reason, same-project blocking user, and block history
- [x] Threaded comments (`POST .../comments`) and notes updates (`PATCH .../tasks/:taskId`)
- [x] Unified Project Task Dashboard (`GET .../tasks/dashboard`) with summary counters & multi-criteria filters
- [x] Admin Panel `/tasks` workspace with expandable sub-tasks, summary cards, filters, and Task Detail modal

**Checkpoint Gate:** All business rules in Sec 4 & Sec 6 verified by automated E2E tests and live `/tasks` UI.

---

## Phase 5 — Delay Reasons & Manager/Admin Review Queue `[x]`

*Spec Coverage: Sec 3.5 (Manager Fallback), Sec 4.5 (Delay Reasons and Manager Acknowledgement)*

### Backend (`backend/`)
- [x] Add `DelayReviewStatus` (`PENDING_REVIEW`, `ACKNOWLEDGED`) and `TaskDelayReason` model (`id`, `companyId`, `taskId`, `submittedByMembershipId`, `reason`, `reviewStatus`, `reviewedByMembershipId`, `reviewedAt`, `managerComment`, `createdAt`)
- [x] `POST /api/v1/companies/:companyId/tasks/:taskId/delay-reasons` — allowed only when task `status === DELAYED` (multiple entries allowed across extensions)
- [x] `GET /api/v1/companies/:companyId/delay-reviews` — dynamic reviewer queue:
  - Direct reports of the logged-in Manager
  - Employees with `managerMembershipId === null` automatically routed to all active `COMPANY_ADMIN`s (and Super Admin)
  - Changing an employee's manager automatically routes pending reviews to the new manager (Sec 3.5)
- [x] `POST /api/v1/companies/:companyId/delay-reviews/:reasonId/acknowledge` — sets `ACKNOWLEDGED`, `reviewedByMembershipId`, `reviewedAt`, and optional `managerComment` (without altering `wasDelayed`)
- [x] Update E2E tests and Swagger docs

### Admin Panel (`admin-panel/`)
- [x] Add `/delay-reviews` page showing Employee, Task, Project, Original Deadline, Days Overdue, Blocked indicator, Delay Reason, and **Acknowledge** modal with comment
- [x] Add **Submit Delay Reason** & **Delay Reason History** sections inside `/tasks` Task Detail modal

**Checkpoint Gate:** A delayed task's reason appears in the assigned manager's queue—and automatically falls back to Company Admins when the manager is unassigned or deactivated.

---

## Phase 6 — Analytics, Overdue Report & Employee Ranking `[x]`

*Spec Coverage: Sec 5 (5.1–5.4), Sec 6.4, FAQ #1, #4, #5*

### Backend (`backend/`)
- [x] Enforce strict access: **Super Admin & Company Admin only** (`@RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)`) per FAQ #4
- [x] `GET /api/v1/companies/:companyId/analytics/overdue-pending` (Sec 5.1) — employee, overdue count, oldest overdue task, average days overdue (based on `originalDeadline`), sorted highest count first, plus drill-down task list
- [x] `GET /api/v1/companies/:companyId/analytics/performance` (Sec 5.2) — per-employee `% Completed before time` (using `companySettings.earlyCompletionHours`), `% Completed on time`, `% Delayed`, plus blocked duration summary (Sec 5.3 #4, Sec 6.4)
- [x] `GET /api/v1/companies/:companyId/analytics/leaderboard` (Sec 5.4) — computes `Timeliness Score` using `companySettings` weights (`weightBeforeTime`, `weightOnTime`, `weightDelayed`), filters by `minTasksForRanking`, applies tie-breakers (total completed, fewer currently overdue), and supports `projectId` + `from`/`to` date range filters
- [x] Add unit & E2E tests verifying exact percentage math (`sum = 100%`), extension immutability, and `403` for non-admin employees

### Admin Panel (`admin-panel/`)
- [x] Add `/analytics` page (visible only to Super Admin & Company Admin) with Project & Date Range filters (`30d`, `Quarter`, `Year`, `Custom`), Overdue Pending report with click-through drawer, Employee Performance breakdown bars, and Ranking Leaderboard (highlighting top performers and most breaches)

**Checkpoint Gate:** Extending or completing a delayed task never removes its delayed classification in any analytics report; employees cannot access analytics endpoints.

---

## Phase 7 — Personal Dashboard & Calendar View `[x]`

*Spec Coverage: Sec 7.1, Sec 7.2, FAQ #7*

### Backend (`backend/`)
- [x] `GET /api/v1/companies/:companyId/me/dashboard` — single aggregated endpoint returning:
  - `myTasks` (assigned to current membership, filterable by project/status/date)
  - `upcomingDeadlines` (`today`, `thisWeek`, `later`)
  - `overdueTasks` (delayed & incomplete)
  - `blockingOthers` (tasks where `blockingMembershipId === currentMembershipId` and `unblockedAt === null`, Sec 6.2)
  - `myBlockedTasks` (user's own tasks with `isBlocked === true`)
- [x] `GET /api/v1/companies/:companyId/me/calendar?from=...&to=...&tz=...` — returns tasks & sub-tasks mapped by `currentDeadline` (with `originalDeadline`, status color metadata, and `isBlocked` flag) in the user's IANA timezone

### Admin Panel (`admin-panel/`)
- [x] Add `/my-work` (Personal Dashboard with *Overdue* highlight, *Upcoming*, *Blocking Others* quick resolve, *My Blocked Tasks*)
- [x] Add `/calendar` (Month / Week / Day grid with status colors, blocked indicator, and click-to-open Task Detail modal)

**Checkpoint Gate:** Tagged blocking users immediately see blocked tasks in their **Blocking Others** list and can resolve them directly.

---

## Phase 8 — In-App Notifications & Daily Task Summary Report `[x]`

*Spec Coverage: Sec 8, FAQ #6*

### Backend (`backend/`)
- [x] Add `Notification` model (`id`, `companyId`, `recipientMembershipId`, `type`, `entityType`, `entityId`, `title`, `body`, `payload`, `isRead`, `readAt`, `createdAt`)
- [x] Emit persisted in-app notifications for all Sec 8 events:
  - Task assigned / reassigned -> New assignee
  - Comment added -> Assignee & creator
  - Deadline approaching (24h before `currentDeadline`) -> Assignee (idempotent guard via `deadlineWarningSentFor`)
  - Task becomes Delayed -> Assignee & project owners
  - Deadline extended -> Assignee
  - Task marked as blocked -> Tagged blocking user & project owners
  - Blocker resolved -> Blocked assignee
- [x] `GET /api/v1/companies/:companyId/notifications` (paginated + unread count) & `PATCH .../read` / `POST .../read-all`
- [x] Add real-time push stream (`@Sse('stream')`)
- [x] Add timezone-aware **Daily Task Summary Report** scheduled job + on-demand admin trigger (`POST .../daily-summary/trigger`)

### Admin Panel (`admin-panel/`)
- [x] Add Topbar Notification Bell with unread badge, dropdown inbox, mark-as-read, live SSE toast/updates, `/notifications` inbox page, and click-through navigation

**Checkpoint Gate:** Task assignment, blocker flags, comments, and auto-delays create real-time in-app notifications without duplicates.

---

## Phase 9 — Super Admin Platform Tools & Production Hardening `[x]`

- [x] **Cross-Company Platform Overview:** Upgrade `/` Overview for Super Admin with platform-wide totals across all companies (companies, active employees, projects, delayed/blocked counts) and clickable Tenant Health Matrix
- [x] **Global Users Management (`/users`):** Super Admin endpoint (`GET/PATCH /api/v1/platform/users`) + UI (`/users`) to list all platform `users`, inspect multi-company memberships, toggle global `User.status`, or grant/revoke `isSuperAdmin`
- [x] **Security & Performance Hardening:**
  - [x] Rate limiting (`@nestjs/throttler`) globally and on `/auth/login` (15/min) and `/auth/refresh` (20/min)
  - [x] Standalone worker entrypoint (`src/worker.ts` + `SCHEDULER_ENABLED=false` API flag) for background sweepers (`[ ]` optional external Redis + BullMQ queue backend)
  - [x] Optional PostgreSQL Row-Level Security (RLS) policy script (`prisma/rls-policies.sql`) + `PrismaService.withTenant()` enforcement per `companyId`
  - [x] Public DB health endpoint (`GET /api/v1/health`) + in-memory E2E coverage (`[ ]` live PostgreSQL integration test suite in CI)

**Checkpoint Gate:** Core Super Admin platform overview, global user governance, rate limiting, RLS policies, worker separation, and health probe verified via E2E & admin-panel checks.

---

## Phase 10 — Mobile Experience (Responsive Web + Installable PWA in `admin-panel/`) `[x]`

*Spec Coverage: Sec 7, Sec 8, FAQ #6, #7, #8*

- [x] Configure installable PWA (`admin-panel/src/app/manifest.ts`, `public/sw.js`, `PwaProvider`) using `/logo.png` (matching `mobile-app/icon.png`) and `#0158ff` light theme + mobile viewport (`viewportFit: 'cover'`)
- [x] **Auth & Super Admin Company Switcher (FAQ #8):** Responsive top bar, mobile drawer with embedded Company Switcher, and sticky bottom tab bar (`MobileBottomNav`) with `Overview` / `My Work`, `Tasks`, `Calendar`, `Alerts` (live unread badge), and `More`
- [x] **Personal Dashboard & Calendar:** Mobile-first `My Work` card views + interactive mobile Calendar dot-matrix Month view with Selected Day Agenda and stacked mobile Week Agenda
- [x] **Task Workspace & Full Feature Parity:** Mobile card list + expandable sub-tasks + responsive modals on `/tasks`, plus mobile-responsive `Analytics`, `Delay Reviews`, `Org Mind Map`, `Projects`, `Members`, `Company Rules`, `Companies`, `Global Users`, and `Settings` (with one-tap PWA install control)
- [x] **In-App Notifications & Live Updates:** Mobile inbox (`flex-col` card rows), responsive notification bell dropdown, and live SSE alerts (`[ ]` native mobile FCM/APNs push remains optional if a native wrapper is added later)

**Checkpoint Gate:** Responsive mobile layout, PWA manifest/service worker, TypeScript check, ESLint check, and live routes verified against `backend/` & `admin-panel/`.

---

## Phase 11 — Future Enhancements (V2 Backlog) `[x]`

*Spec Coverage: Sec 12*

- [x] Task-to-task dependency DAG (`task_dependencies` with cycle detection + prerequisite completion enforcement + UI inside `/tasks`)
- [x] Recurring tasks & reusable task templates (`task_templates` + auto-spawning scheduler + `/tasks` Templates dialog)
- [x] File attachments on tasks and comments via S3/R2 SigV4 pre-signed URLs + local direct-link fallback (`task_attachments`)
- [x] Exportable CSV (`GET /analytics/export`) + printable PDF analytics reports in `/analytics`
- [x] External integrations: signed iCalendar `.ics` live feed (`/calendar/feed.ics`), Slack incoming webhook alerts & test ping, and `emailDigestEnabled` company setting (`[ ]` optional external SMTP provider credentials for outbound mail)
