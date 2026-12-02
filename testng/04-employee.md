# Role 04 — Employee / Contributor Manual Test Checklist

- **Test Account:** `employee@acme.local` / `Password@123` (`Charlie Employee`)
- **Role & Reporting:** `EMPLOYEE` in `Acme Corp`, reports to `Bob Manager`
- **Tester:** _[Your Name]_ | **Device / Browser:** _[e.g. Android APK / Desktop Chrome]_ | **Date:** _[YYYY-MM-DD]_

---

## Test Cases

### `EM-01` — Login & Personal Dashboard (`/my-work`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Sign in with `employee@acme.local` / `Password@123`.
  2. Navigate to `/my-work`.
  3. Inspect summary KPI strip (`My Tasks`, `Overdue`, `Due Today`, `This Week`, `Blocking Others`, `My Blocked`), **Overdue / Delayed Tasks** banner, **My Blocked Tasks**, **Upcoming Deadlines** (`Today`, `This Week`, `Later`), and **All My Tasks**.
  4. Test filters (Project, Status, Date range).
- **Expected:**
  - Only Charlie's tasks in `Acme Corp` display accurately in `Asia/Kolkata` timezone.
  - Overdue/Delayed tasks appear prominently at the top.
- **Feedback:**
  > 

---

### `EM-02` — Calendar View & External iCal Sync (`/calendar`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open `/calendar`.
  2. Switch between **Month**, **Week**, and **Day** views, and click **Today** / `<` / `>`.
  3. Tap a task pill/item -> inspect Modal (Current vs Original Deadline, Block reason) -> test **Mark Completed** or **Open Tasks Workspace**.
  4. Click **iCal Feed** -> test **Copy** feed URL and **Download .ics**, then open the signed `/api/v1/calendar/feed.ics?token=...` URL in browser.
- **Expected:**
  - Extended deadlines show on their `currentDeadline` date; delayed/blocked indicators are clearly colored.
  - `.ics` feed starts with `BEGIN:VCALENDAR` and includes `VEVENT` items cleanly.
- **Feedback:**
  > 

---

### `EM-03` — Task Execution, Notes, Comments & Attachments (`/tasks`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open `/tasks` -> open `Build Auth & Multi-Tenant API`.
  2. Update **Notes** -> click **Save Notes** -> reopen task to verify persistence.
  3. Post a **Comment** in Comments thread.
  4. Under **Attachments**, enter a file name + optional URL -> click **Attach File**, then test removing a test attachment.
  5. Complete sub-task (`Write Refresh Token Reuse Detection Tests`) then complete the parent task.
- **Expected:**
  - Notes, comments, and attachments persist cleanly and trigger assignee/creator notifications.
- **Feedback:**
  > 

---

### `EM-04` — Block Task & Submit Delay Reason (`/tasks`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open an `IN_PROGRESS` task assigned to Charlie -> try flagging **Blocked** WITHOUT selecting a teammate or reason -> confirm validation prevents it.
  2. Select `Bob Manager` + enter reason (`Waiting for staging API keys`) -> submit.
  3. On a `DELAYED` task, submit a **Delay Reason** for manager review.
- **Expected:**
  - Task shows `Blocked` badge, attributes blocker to `Bob Manager`, and notifies Bob.
  - Delay reason goes to `Pending Review` routed automatically to `Bob Manager`!
- **Feedback:**
  > 

---

### `EM-05` — Notifications Bell, Real-time Alerts & Account Settings (`/notifications`, `/settings`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Inspect top-bar Bell badge and open dropdown (`Mark all read`, click item deep link).
  2. Open `/notifications` -> toggle **All** vs **Unread**, verify tap marks notification read and navigates to target screen.
  3. Open `/settings` -> verify `/auth/me` profile details (`Timezone`, `Platform Role`) and Change Password form validation (`minLength 8`). *(Skip actual password change if reusing `Password@123`, or change and test login.)*
- **Expected:**
  - Unread badge updates cleanly both on TopBar Bell and Mobile Bottom Nav `Alerts` tab.
- **Feedback:**
  > 

---

### `EM-06` — RBAC Restrictions Verification
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. While logged in as `employee@acme.local`, verify `/` hides `Resolved Permissions` / `Active Capabilities`, and sidebar hides `Companies`, `Global Users`, `Analytics`, `Company Rules`, and `Roles & Matrix`.
  2. Manually visit `/companies`, `/users`, `/analytics`, `/roles`, and `/company-settings`.
  3. Open a task and verify `Grant Deadline Extension` is hidden for regular team members (Project Admin / Company Admin / Super Admin only).
- **Expected:**
  - Restricted screens display access-restricted guards without leaking tenant data or admin permissions.
- **Feedback:**
  > 

---

## Role Summary Notes
- **Overall Result:** 
- **Blockers / Bugs Found:** 
