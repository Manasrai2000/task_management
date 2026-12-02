# Role 03 — Project Owner & Reporting Manager Manual Test Checklist

- **Test Account:** `manager@acme.local` / `Password@123` (`Bob Manager`)
- **Role & Relationships:** `EMPLOYEE` in `Acme Corp`, **Project Owner** on `Platform Launch`, **Direct Reporting Manager** of `Charlie Employee`
- **Tester:** _[Your Name]_ | **Device / Browser:** _[e.g. Android APK / Desktop Chrome]_ | **Date:** _[YYYY-MM-DD]_

---

## Test Cases

### `PM-01` — Restricted Admin Visibility + Project Owner Powers
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Sign in with `manager@acme.local` / `Password@123`.
  2. Inspect Sidebar navigation.
  3. Open `/projects` -> confirm whether **New Project** appears (depends on `Company Rules -> allowProjectOwnersCreateProjects`).
  4. On `Platform Launch`, test updating project members.
- **Expected:**
  - `Companies`, `Global Users`, `Analytics`, `Company Rules` are hidden from sidebar.
  - Bob can manage project members on `Platform Launch` because he is a Project Owner.
- **Feedback:**
  > 

---

### `PM-02` — Create Tasks & Sub-tasks + Deadline Rule (`/tasks`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open `/tasks`.
  2. Click **New Task**, select `Platform Launch`, assign to `Charlie Employee`, set deadline +4 days.
  3. Open the newly created task -> click **Add Sub-task**, first try setting sub-task deadline LATER than parent deadline -> verify validation blocks it.
  4. Set valid sub-task deadline `<=` parent deadline -> save.
  5. Try completing parent task while sub-task is still `IN_PROGRESS`.
- **Expected:**
  - Sub-task deadline > parent deadline is rejected cleanly.
  - Parent task completion is blocked until all sub-tasks are `COMPLETED`.
- **Feedback:**
  > 

---

### `PM-03` — Deadline Extension Without Clearing Original Deadline (`/tasks`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open an active/delayed task (`Configure Production Push Certificates` or a test task).
  2. In **Grant Deadline Extension**, pick a future `newDeadline` + enter reason -> submit.
  3. Inspect `Original Deadline`, `Current Deadline`, `Delayed Classification` badge, and Activity History.
- **Expected:**
  - `Current Deadline` updates to the new date and appears on Calendar at the new date.
  - `Original Deadline` and `Delayed` classification (`wasDelayed: true`) remain preserved cleanly!
- **Feedback:**
  > 

---

### `PM-04` — Task Dependency DAG & Cycle Detection (`/tasks`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open Task B -> in **Dependencies / Prerequisites**, link Task A as a prerequisite.
  2. Open Task A -> try linking Task B as a prerequisite of Task A (circular cycle `A -> B -> A`).
  3. Try completing Task B before Task A is `COMPLETED`.
  4. Complete Task A, then complete Task B.
- **Expected:**
  - Circular dependency shows clear error (`Circular task dependency detected in DAG`) and is blocked.
  - Task B cannot complete until Task A completes, then succeeds cleanly once Task A is done.
- **Feedback:**
  > 

---

### `PM-05` — Reusable & Recurring Task Templates (`/tasks`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. On `/tasks`, click **Templates**.
  2. Create a template (`Project: Platform Launch`, `Frequency: WEEKLY`, `+3 days due`).
  3. Click **Spawn** on the created template.
  4. Delete a test template afterwards.
- **Expected:**
  - Template creates cleanly and **Spawn** creates a live task in `/tasks` immediately.
- **Feedback:**
  > 

---

### `PM-06` — Resolve Blocker ("Blocking Others") & Delay Review Queue (`/my-work`, `/delay-reviews`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open `/my-work` -> check **Blocking Others** section (should list `Configure Production Push Certificates` where Charlie is waiting on Bob!).
  2. Click **Resolve** / **Unblock** (or test from `/tasks` task detail).
  3. Open `/delay-reviews` -> view Charlie's submitted delay reason (`Apple Developer team invite is still pending approval from IT.`).
  4. Acknowledge it with a manager comment (`Approved IT escalation`).
- **Expected:**
  - Resolving blocker clears `Blocked` badge and notifies assignee (`BLOCKER_RESOLVED`).
  - Acknowledging delay reason updates status to `Acknowledged` and notifies `Charlie Employee`.
- **Feedback:**
  > 

---

## Role Summary Notes
- **Overall Result:** 
- **Blockers / Bugs Found:** 
