# Leadflow → TaskFlow Complete Merge Documentation

> **Scope:** Full feature, data model, API, RBAC, and **View/UI architecture** specification for merging all **Leadflow (Lead Management Tool)** features into **TaskFlow (Task Management)**.  
> **Excluded:** **Coupons module** (`_app.coupons.tsx`, `Coupon.js`, `/admin/coupons/*`, `coupons-store.ts`, `src/components/coupons/*`, `coupon.view`, `coupon.manage`, and coupon fields in signup/license) is **intentionally excluded** per requirements.

---

## 1. High-Level Merge Strategy

Instead of running two separate apps connected via OAuth integration, **Leadflow's modules become first-class modules inside TaskFlow**:
- **Unified Auth & Users:** TaskFlow's existing users, workspaces/companies, and authentication replace Leadflow's separate user/auth system. Map Leadflow's 4-tier RBAC (`super_admin`, `org_admin`, `manager`, `user`) onto TaskFlow's workspace roles & permissions.
- **Unified Tasks:** Leadflow's `Task` feature merges directly into TaskFlow's native `tasks` table by adding an optional `leadId` relation (and keeping TaskFlow's existing `My Work`, `Tasks`, `Calendar`, and `Task Detail` views).
- **New Modules Added to TaskFlow:**
  1. **Dashboard** (Lead KPIs, Trend charts, Recent Activity)
  2. **Leads** (List/Table, Bulk Excel/CSV Upload, Excel Export, Lead Detail with Notes, Files, Follow-ups, Meeting Notes, Transfer, Co-Assign, Linked Tasks, Activity Timeline)
  3. **Events** (Event management + Event-to-Lead conversion analytics)
  4. **Reports** (Pipeline, Conversion, Source, Team Performance, Event Analytics)
  5. **Notifications** (Bell popover + full page + real-time Socket.IO)
  6. **Organizations / Licenses** (if not already covered by TaskFlow's Companies/Platform module)
  7. **Global Search (`⌘K`)** across Leads, Tasks, and Users

---

## 2. Views & UI Architecture (Preservation Guide)

> **Important:** Follow these exact view structures, layouts, and interaction patterns so the Lead Management UX remains intact inside TaskFlow without breaking existing TaskFlow views.

### 2.1 App Shell & Navigation (`_app.tsx`, `app-sidebar.tsx`, `app-header.tsx`)
- **Layout:** Left collapsible icon sidebar (`SidebarProvider` + `SidebarInset`) + top sticky header + scrollable `<main className="flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">`.
- **Sidebar Groups (Coupons omitted):**
  - **Workspace:**
    - `Dashboard` (`/dashboard`, perm: `report.view`)
    - `Leads` (`/leads`, perm: `lead.view`)
    - `Tasks` (`/tasks`, perm: `task.view`) — *use TaskFlow's existing Tasks/My Work*
    - `Events` (`/events`, perm: `event.view`)
    - `Reports` (`/reports`, perm: `report.view`)
    - `Notifications` (`/notifications`, perm: `lead.view`)
  - **Manage:**
    - `Users` (`/users`, perm: `user.view`)
    - `Organizations` (`/organizations`, perm: `org.view_all`)
    - `Settings` (`/settings`, perm: `settings.manage_org`)
- **Top Header (`app-header.tsx`):**
  - Sidebar collapse trigger
  - **Global Search (`global-search.tsx`)** — `⌘K` command palette searching Leads, Tasks, and Users
  - **Notifications Popover (`notifications-popover.tsx`)** — unread badge count, quick mark-read, link to `/notifications`
  - Theme toggle (Light/Dark) + User profile menu

---

### 2.2 Module-by-Module View Specifications

#### A. Leads List View (`src/routes/_app.leads.index.tsx`)
- **Header & Actions:** Page title + `+ New lead` (`lead.create`), `Bulk upload` (`lead.bulk_upload`), `Export Excel` (`lead.export` using `xlsx`).
- **Filter & Control Bar:**
  - Debounced search input (`300ms`) matching `name`, `email`, `company`, `ownerName`
  - **Status filter:** `all` | `new` | `contacted` | `qualified` | `proposal` | `won` | `lost` | `archived`
  - **Source filter:** `all` | `web` | `referral` | `event` | `outbound` | `ads` | `other`
  - **Column visibility popover:** toggle `company`, `status`, `owner`, `value`, `created`
- **Table View:**
  - Sortable columns (`name`, `company`, `status`, `ownerName`, `value`, `createdAt`)
  - Row checkbox selection (bulk selection state)
  - Status badge (`lead-status-badge.tsx`)
  - Pagination (`10` rows/page default)
  - Row actions: View (`/leads/:leadId`), Edit (`LeadFormDialog`), Archive (`lead.archive`), Delete (`lead.delete`)
- **Dialogs:**
  - `LeadFormDialog` (`src/components/leads/lead-form-dialog.tsx`): Create/Edit lead (`name`, `email`, `phone`, `countryCode`, `country`, `state`, `company`, `event`, `source`, `status`, `value`, `currency`, `alternativeContact`).
  - `LeadBulkUploadDialog` (`src/components/leads/lead-bulk-upload-dialog.tsx`): Upload `.xlsx`/`.csv` → preview parsed rows & validation errors → bulk import into DB.

#### B. Lead Detail View (`src/routes/_app.leads.$leadId.tsx`)
- **2-Column Layout:**
  - **Left / Main Column:**
    1. **Lead Overview Card:** Name, company, email, phone, location (`country`, `state`), source, value + currency, status quick-switcher (`new` → `contacted` → `qualified` → `proposal` → `won` / `lost`), alternative contact.
    2. **Notes & Meeting Notes:** Add/view timestamped notes (`notes`) and meeting transcripts (`meetingNotes`).
    3. **Files / Attachments:** Upload attachments (`POST /leads/:id/files` via Multer) and view/download list (`files`).
    4. **Linked Tasks Card:** Lists tasks where `task.leadId === leadId`, with `+ New task` button opening `TaskFormDialog` pre-bound to `leadId` & `leadName`.
    5. **Activity Timeline:** Chronological audit log (`created`, `updated`, `status`, `note`, `assigned`, `transferred`, `archived`, `imported`, `file_uploaded`, `co_assigned`).
  - **Right / Side Column:**
    1. **Ownership & Assignment:** Primary `owner` + `Transfer Lead` (`lead.transfer`) + `Co-Assignees` (`lead.edit`).
    2. **Follow-ups:** Scheduled follow-ups (`scheduledAt`, `note`, `completed`).
    3. **Danger / Lifecycle Actions:** Archive (`lead.archive`) / Delete (`lead.delete`).

#### C. Tasks View (`src/routes/_app.tasks.tsx`)
- **KPI Strip (4 cards):** `To do`, `In progress`, `Done`, `Overdue`.
- **Filter Bar:** Search (`title`, `assignee`, `description`), Multi-status checkbox popover (`todo`, `in_progress`, `blocked`, `done`), Priority select (`low`, `medium`, `high`, `urgent`), Assignee select, `Hide Done` toggle.
- **3 View Modes (`Tabs`):**
  1. **Board View** (Kanban columns by status)
  2. **List View** (Table/list with status toggle, edit, delete)
  3. **Calendar View** (`src/components/tasks/task-calendar.tsx` — monthly grid with click-to-create on a date)
- **Form Dialog (`src/components/tasks/task-form-dialog.tsx`):** Title, Description, Status, Priority, Due date (`datetime-local`), Searchable Assignee Combobox (`Popover + Command`), optional `leadId`.
- **Merge Note for TaskFlow:** Map these directly onto TaskFlow's existing Task views/models (`leadId` optional foreign key on `tasks`), preserving TaskFlow's existing `My Work` & `Tasks` UI while adding the `leadId` link & Lead Detail `Linked Tasks` card.

#### D. Dashboard View (`src/routes/_app.dashboard.tsx`)
- **KPI Cards:** Total Leads, Won Leads, Pipeline Value, Active Tasks / Conversion Rate (scoped by role: org-wide for Admins/Managers, own leads for `user`).
- **Charts (`recharts` `ResponsiveContainer`):**
  - Lead creation & conversion trend (`7d` / `30d` / `90d`)
  - Pipeline stage breakdown
- **Recent Activity Feed:** Latest lead & task events across the workspace.

#### E. Events View (`src/routes/_app.events.tsx`)
- **Purpose:** Track marketing/sales events (`webinar`, `conference`, `meetup`, `internal`, `exhibition`) and measure lead ROI.
- **Views:** Event list/cards + Event Analytics summary (`capacity`, `attendees`, `leadsCaptured`, `interestedCount`, `finalizedCount`).
- **Dialog (`src/components/events/event-form-dialog.tsx`):** Create/Edit event (`name`, `description`, `type`, `status`: `upcoming|live|past|cancelled`, `location`, `startsAt`, `endsAt`, `capacity`).

#### F. Reports View (`src/routes/_app.reports.tsx`)
- **Charts (`recharts` `ResponsiveContainer`):**
  - Pipeline funnel & value by status
  - Lead source attribution (`web`, `referral`, `event`, `outbound`, `ads`, `other`)
  - Team / owner performance
  - Event conversion metrics

#### G. Users, Organizations, Notifications & Settings
- **Users (`_app.users.tsx` + `user-form-dialog.tsx`):** KPI strip (`Total`, `Active`, `Invited`, `Admins`), search + role + status filters, table with Invite, Edit, Assign Manager (`managerId`), Reset Password, Archive. *(When merged into TaskFlow, use TaskFlow's Members/Users module and add `managerId` if needed for lead hierarchy.)*
- **Organizations (`_app.organizations.tsx`):** Super-Admin multi-tenant management (`name`, `slug`, `ownerEmail`, `status`, `plan`, `maxSeats`, `usedSeats`, `mrr`). *(Map to TaskFlow's Companies/Platform module.)*
- **Notifications (`_app.notifications.tsx` + `notifications-popover.tsx`):** Bell dropdown + full page with `unreadCount`, `markRead`, `markAllRead`, and real-time Socket.IO `notification` events.
- **Settings (`_app.settings.tsx`):** Tabs: `Profile`, `Organization` (`timezone`, `currency`, `leadAutoAssign`, `notifyOnAssignment`), `Appearance` (theme), `Notifications`. *(Remove the `Integrations` TaskFlow bridge tab once merged natively.)*

---

## 3. Data Models (Leadflow → TaskFlow Prisma Schema)

Below are the core Leadflow models (excluding `Coupon`) to add/extend in TaskFlow's Prisma/PostgreSQL schema:

### 3.1 `Lead` (`lead-backend/src/models/Lead.js`)
| Field | Type | Notes |
|-------|------|-------|
| `id` | `UUID` (PK) | |
| `companyId` / `workspaceId` | `UUID` (FK) | Tenant/workspace scope |
| `name` | `String` | Required |
| `email` | `String?` | Lowercase, indexed |
| `phone` | `String?` | |
| `countryCode`, `country`, `state` | `String?` | |
| `company` | `String?` | Lead's company name |
| `event` | `String?` | Originating event name/ref |
| `source` | `Enum` | `web`, `referral`, `event`, `outbound`, `ads`, `other` |
| `status` | `Enum` | `new`, `contacted`, `qualified`, `proposal`, `won`, `lost`, `archived` |
| `value` | `Decimal?` | Deal value |
| `currency` | `String` | Default `INR` |
| `ownerId` | `UUID` (FK → User) | Primary owner |
| `coAssigneeIds` | `UUID[]` / Join table | Co-assigned teammates |
| `alternativeContact` | `Json?` | `{ name, email, phone }` |
| `notes` | `Relation / Json[]` | `{ authorId, authorName, text, at }` |
| `files` | `Relation / Json[]` | `{ filename, originalName, mimeType, size, path, uploadedBy, at }` |
| `followUps` | `Relation / Json[]` | `{ scheduledAt, note, completed, createdBy }` |
| `meetingNotes` | `Relation / Json[]` | `{ title, transcript, at, authorId }` |
| `assignmentHistory` | `Relation / Json[]` | `{ fromUserId, toUserId, type: 'assign'|'transfer'|'co_assign', actorId, at }` |
| `activity` | `Relation / Json[]` | `{ actorId, actorName, type, message, meta, at }` |
| `isArchived` | `Boolean` | Default `false` |

### 3.2 `Task` Extension (`lead-backend/src/models/Task.js`)
TaskFlow already has `tasks`. Ensure these fields exist/align:
- `leadId` (`UUID?`, FK → `Lead`, nullable) — links a task to a lead.
- `priority` (`low`, `medium`, `high`, `urgent` ↔ TaskFlow `LOW`, `NORMAL`, `HIGH`, `URGENT`).
- `status` (`todo`, `in_progress`, `blocked`, `done` ↔ TaskFlow task statuses).

### 3.3 `Event` (`lead-backend/src/models/Event.js`)
- `id`, `companyId`, `name`, `description`, `type` (`webinar`, `conference`, `meetup`, `internal`, `exhibition`), `status` (`upcoming`, `live`, `past`, `cancelled`), `location`, `startsAt`, `endsAt`, `capacity`, `attendees`, `leadsCaptured`, `interestedCount`, `finalizedCount`, `ownerId`.

### 3.4 `Organization` Settings & `License` (`Organization.js`, `License.js`)
- `settings`: `{ timezone, currency, leadAutoAssign, notifyOnAssignment }`
- `License`: `{ organizationId, plan: 'trial'|'starter'|'growth'|'enterprise', seats, amount, status: 'pending'|'active'|'failed'|'expired', startsAt, expiresAt }` *(without `couponCode`)*

### 3.5 `Notification` (`Notification.js`)
- `userId`, `organizationId`, `kind` (`lead`, `task`, `event`, `system`), `title`, `body`, `href`, `readAt`.

---

## 4. Backend API Endpoints Reference (Excluding Coupons)

All endpoints live under `/api/v1` and require JWT auth + RBAC permission check (except public auth routes):

| Module | Method | Path | Permission / Access |
|--------|--------|------|---------------------|
| **Dashboard** | `GET` | `/dashboard/kpis` | `report.view` |
| | `GET` | `/dashboard/trend` | `report.view` |
| | `GET` | `/dashboard/activity` | `report.view` |
| **Leads** | `GET` | `/leads` | `lead.view` (scoped by `lead.view_all` or owner/co-assignee) |
| | `POST` | `/leads` | `lead.create` |
| | `POST` | `/leads/bulk/preview` | `lead.bulk_upload` (multipart Excel/CSV) |
| | `POST` | `/leads/bulk/import` | `lead.bulk_upload` |
| | `GET` | `/leads/:id` | `lead.view` |
| | `PATCH` | `/leads/:id` | `lead.edit` |
| | `DELETE` | `/leads/:id` | `lead.delete` |
| | `POST` | `/leads/:id/archive` | `lead.archive` |
| | `POST` | `/leads/:id/transfer` | `lead.transfer` |
| | `POST` | `/leads/:id/co-assign` | `lead.edit` |
| | `POST` | `/leads/:id/notes` | `lead.edit` |
| | `POST` | `/leads/:id/files` | `lead.edit` (multipart file upload) |
| **Tasks** | `GET` | `/tasks` | `task.view` (supports `leadId` filter) |
| | `GET` | `/tasks/:id` | `task.view` |
| | `POST` | `/tasks` | `task.create` |
| | `PATCH` | `/tasks/:id` | `task.edit` |
| | `POST` | `/tasks/:id/complete` | `task.edit` |
| | `DELETE` | `/tasks/:id` | `task.delete` |
| **Events** | `GET` | `/events` | `event.view` |
| | `GET` | `/events/analytics` | `event.view` |
| | `POST` | `/events` | `event.manage` |
| | `PATCH` | `/events/:id` | `event.manage` |
| | `DELETE` | `/events/:id` | `event.manage` |
| **Users** | `GET` | `/users` | `user.view` |
| | `POST` | `/users` | `user.create` |
| | `GET` | `/users/:id` | `user.view` |
| | `PATCH` | `/users/:id` | `user.edit` |
| | `POST` | `/users/:id/assign-manager` | `user.assign_role` |
| | `POST` | `/users/:id/reset-password` | `user.edit` |
| | `POST` | `/users/:id/archive` | `user.delete` |
| **Notifications** | `GET` | `/notifications` | Authenticated |
| | `GET` | `/notifications/unread-count` | Authenticated |
| | `PATCH` | `/notifications/:id/read` | Authenticated |
| | `POST` | `/notifications/read-all` | Authenticated |
| **Organization & Billing** | `GET` | `/organization` | `settings.manage_org` |
| | `PATCH` | `/organization` | `settings.manage_org` |
| | `PATCH` | `/organization/settings` | `settings.manage_org` |
| | `GET` | `/license` | `settings.manage_billing` |
| | `POST` | `/license/purchase` | `settings.manage_billing` |
| | `POST` | `/license/:id/confirm-payment` | `settings.manage_billing` |
| **Super Admin Orgs** | `GET/POST/PATCH/DELETE` | `/admin/organizations` | `super_admin` |

---

## 5. RBAC Permission Matrix (Coupons Excluded)

Roles: `super_admin`, `org_admin`, `manager`, `user`

- **Leads:** `lead.view`, `lead.view_all`, `lead.create`, `lead.edit`, `lead.delete`, `lead.archive`, `lead.transfer`, `lead.bulk_upload`, `lead.export`
- **Tasks:** `task.view`, `task.view_all`, `task.create`, `task.edit`, `task.delete`
- **Events:** `event.view`, `event.manage`
- **Reports:** `report.view`, `report.view_all`
- **Users:** `user.view`, `user.create`, `user.edit`, `user.delete`, `user.assign_role`
- **Settings & Orgs:** `org.view_all`, `org.manage`, `settings.manage_org`, `settings.manage_billing`

> **Data Scoping Rule:** Users without `lead.view_all` / `task.view_all` only see leads/tasks where they are `ownerId` / `coAssigneeIds` / `assignedTo` (and managers see their direct reports' records).

---

## 6. Recommended Merge Execution Order in TaskFlow

1. **Phase 1 — Database & Permissions:**
   - Add `Lead` (and sub-models: notes, files, followUps, meetingNotes, activity, assignmentHistory) and `Event` tables to TaskFlow's Prisma schema.
   - Add `leadId` FK on TaskFlow's `Task` table.
   - Add Lead/Event/Report permissions to TaskFlow's RBAC matrix.
2. **Phase 2 — Backend Modules (NestJS):**
   - Implement `LeadsModule` (CRUD, bulk Excel/CSV preview+import, file upload, notes, transfer, co-assign, archive).
   - Implement `EventsModule` (CRUD + analytics) & `LeadDashboardModule` / `ReportsModule`.
   - Hook Lead/Event notifications into TaskFlow's existing Notification + Socket.IO/Push system.
3. **Phase 3 — Frontend Routes & Views (Next.js):**
   - Add `Leads` (`/leads`, `/leads/[id]`), `Events` (`/events`), `Reports` (`/reports`), and `Lead Dashboard` to TaskFlow's existing sidebar without altering TaskFlow's existing `My Work` / `Tasks` / `Calendar` layouts.
   - Port `LeadFormDialog`, `LeadBulkUploadDialog`, `EventFormDialog`, and `GlobalSearch` (`⌘K`), keeping exact table columns, filters, and 2-column Lead Detail layout.
   - Replace Leadflow's `TaskFormDialog` calls with TaskFlow's native task creation modal (passing `leadId` when opened from `/leads/[id]`).
4. **Phase 4 — Cleanup:**
   - Once merged, retire the `/internal/integrations/*` bridge between Leadflow and TaskFlow since both run in one unified database & auth session.
