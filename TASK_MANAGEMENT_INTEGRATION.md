# Task Management Integration Specification (For Task Management Team)

## 1. Objective
Task Management will act as the **source of truth** for users and tasks.  
Lead Generation will:
1. Fetch the assignable user list from Task Management for its assignee dropdown.
2. Create tasks in Task Management when a lead-related task is assigned, using that user's ID so the task appears in the user's existing **My Tasks** section.
3. Store the returned `taskId` to link directly to Task Management's existing **Task Detail** page.

---

## 2. Security & Authentication Requirements

All calls happen **server-to-server over HTTPS** (`Lead Generation backend → Task Management backend`).

1. **Service Client & Token Validation (OAuth / Service Credentials)**
   - Create a dedicated service client for Lead Generation (credentials stored in backend secrets, never exposed to frontend).
   - Issue **short-lived access tokens** with scopes strictly limited to:
     - `users:read`
     - `tasks:create`
   - On every `/internal/integrations/*` request, Task Management must validate:
     - Token signature & **expiry** (`exp`)
     - Token **audience** (`aud`)
     - Required **scope** (`users:read` or `tasks:create`)
2. **Workspace & User Validation**
   - Bind the integration client/token to its **allowed workspace**.
   - Reject any request attempting to read users or assign tasks outside that workspace.

---

## 3. API Endpoints to Implement

### A. Fetch Assignable Users
- **Endpoint:** `GET /internal/integrations/users`
- **Required Scope:** `users:read`
- **Behavior:**
  - Filter users by the integration's **allowed workspace**.
  - Return **only active, assignable users**.
- **Response Format (JSON):**
  ```json
  {
    "users": [
      {
        "id": "usr_12345",
        "name": "Rahul Sharma"
      }
    ]
  }
  ```
  > `id` and `name` are required for Lead Generation's assignee dropdown.

---

### B. Create Task (Idempotent)
- **Endpoint:** `POST /internal/integrations/tasks`
- **Required Scope:** `tasks:create`
- **Request Body (JSON):**
  ```json
  {
    "assigneeUserId": "usr_12345",
    "title": "Follow up with Acme Corp",
    "description": "Call lead regarding pricing proposal",
    "dueDate": "2026-12-15T10:00:00.000Z",
    "leadId": "lead_98765",
    "externalAssignmentId": "assign_uuid_001"
  }
  ```
- **Validation & Business Logic:**
  1. Validate required fields (`assigneeUserId`, `title`, `externalAssignmentId`, `leadId`, etc.).
  2. Verify `assigneeUserId` exists, is **active**, and belongs to the integration's **allowed workspace** (return `400`/`404`/`403` if invalid or inactive).
  3. **Idempotency / Duplicate Protection:**
     - Check if a task with `externalAssignmentId` already exists.
     - If it **already exists** (e.g., Lead Generation retried after a network timeout), **do not create a duplicate task** — return `200 OK` with the existing `taskId`.
     - Otherwise, create the task assigned to `assigneeUserId` so it appears in their **My Tasks** section.
- **Response Format (JSON):**
  ```json
  {
    "taskId": "task_67890"
  }
  ```

---

## 4. Database / Schema Changes (Task Management Side)

Update the Task model/table to support idempotency and lead linking:
- `externalAssignmentId` (`string`, **unique constraint / unique index**, nullable/sparse for non-integration tasks)
- `leadId` (`string`, optional — stores the originating Lead ID from Lead Generation for traceability)

---

## 5. Task Detail Page Compatibility
- Lead Generation will save the returned `taskId` and link users to Task Management's **existing Task Detail page** (e.g., `/tasks/:taskId` or your existing route).
- Confirm the exact Task Detail URL pattern to share with the Lead Generation team.

---

## 6. Out of Scope for Now (Future Phase)
- **Task Status Sync (`Completed`):** If Lead Generation later needs to display when a task is marked `Completed` in Task Management, a status sync mechanism (webhook or status-pull endpoint) will be added separately.

---

## 7. Implementation Checklist for Task Management Team
- [ ] Configure dedicated OAuth/service client for Lead Generation with `users:read` and `tasks:create` scopes.
- [ ] Add middleware to verify token `aud`, `exp`, `scope`, and allowed workspace on `/internal/integrations/*`.
- [ ] Implement `GET /internal/integrations/users` returning active, assignable workspace users (`id`, `name`).
- [ ] Add unique constraint on `externalAssignmentId` (and optional `leadId` field) in the Task schema.
- [ ] Implement `POST /internal/integrations/tasks` with active-assignee validation and idempotent retry handling (return existing `taskId` on duplicate `externalAssignmentId`).
- [ ] Verify created tasks appear in the assignee's **My Tasks** section and open cleanly on the existing Task Detail page.
- [ ] Share base URL, auth token/client details, and Task Detail URL format with Lead Generation.
