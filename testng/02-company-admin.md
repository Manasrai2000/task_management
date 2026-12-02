# Role 02 — Company Admin Manual Test Checklist

- **Test Account:** `admin@acme.local` / `Password@123` (`Alice Admin`)
- **Scope:** `COMPANY_ADMIN` in both `Acme Corp` and `Globex Inc` (`isSuperAdmin: false`)
- **Tester:** _[Your Name]_ | **Device / Browser:** _[e.g. Android APK / Desktop Chrome]_ | **Date:** _[YYYY-MM-DD]_

---

## Test Cases

### `CA-01` — Multi-Company Switching & Tenant Isolation
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Sign in as `admin@acme.local`.
  2. Verify sidebar hides Super Admin routes (`Companies`, `Global Users`).
  3. Use TopBar Company Switcher to switch between **Acme Corp** and **Globex Inc**.
- **Expected:**
  - Only `Acme Corp` and `Globex Inc` appear in switcher.
  - `Acme Corp` projects (`Platform Launch`) do NOT leak when switched to `Globex Inc`.
- **Feedback:**
  > 

---

### `CA-02` — Members Onboarding & Reporting Line Assignment (`/members`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. In `Acme Corp`, navigate to `/members`.
  2. Click **Add Member**, onboard `qa@acme.local` (`EMPLOYEE`, Designation: `QA Engineer`, Manager: `Bob Manager`).
  3. Click **Manager** on a member to reassign reporting line; verify self-manager / cycle is rejected.
  4. Deactivate and reactivate a test member.
- **Expected:**
  - New member appears immediately with correct manager line.
  - Deactivated member loses company access; reactivated regains it.
- **Feedback:**
  > 

---

### `CA-03` — Organizational Mind Map (`/org-map`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open `/org-map`.
  2. Toggle **Top-Down** and **Left-Right** layouts.
  3. Test **Zoom In / Out / Reset**, Collapse/Expand nodes, Search (`Charlie`), and tap a node to view the Inspector panel.
- **Expected:**
  - `Alice Admin` sits at root/fallback with `Bob Manager` -> `Charlie Employee` hierarchy clearly connected.
  - Responsive scrolling/panning works smoothly on both desktop and mobile.
- **Feedback:**
  > 

---

### `CA-04` — Company Rules, Scoring Weights & Integrations (`/company-settings`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open `/company-settings`.
  2. Update `Early Completion Threshold`, `Score Weights`, `Min Tasks for Ranking`, `Daily Summary Hour`, and toggle `Allow Project Owners to create new projects`.
  3. Enter a Slack Webhook URL (optional) & toggle `Enable external email digest summaries`, then click **Save Company Settings** (and **Test Slack** if using a webhook).
- **Expected:**
  - Settings persist across page reload; score formula preview updates live.
- **Feedback:**
  > 

---

### `CA-05` — Projects & Multiple Project Owners (`/projects`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open `/projects`.
  2. Click **New Project**, assign 2+ Project Owners (`Alice Admin` + `Bob Manager`) and Members (`Charlie Employee`).
  3. Edit an existing project's dates/status and update team owners/members.
- **Expected:**
  - Multiple owners display cleanly in roster badges; project requires at least 1 owner.
- **Feedback:**
  > 

---

### `CA-06` — Analytics, Leaderboard, CSV Export & Print/PDF (`/analytics`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open `/analytics`.
  2. Switch between tabs: **Leaderboard**, **Performance %**, and **Overdue Pending** (click `View Tasks` drilldown on overdue employee).
  3. Filter by Project and Date Range (`All Time`, `30 Days`, `Custom`).
  4. Click **Export CSV** and verify downloaded `.csv` file opens with employee rankings & metrics.
  5. Click **Print / PDF** to check print dialog layout.
- **Expected:**
  - Timeliness metrics use immutable `originalDeadline`; blocked hours overlay displays cleanly.
  - CSV downloads cleanly with ranked employees and columns intact.
- **Feedback:**
  > 

---

### `CA-07` — Delay Review Fallback Queue & Daily Summary (`/delay-reviews`, `/notifications`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open `/delay-reviews`, toggle `My / Fallback Queue` and `All Company`.
  2. Acknowledge a pending delay reason with an optional manager comment.
  3. Open `/notifications` and click **Send Daily Summary** -> confirm notification digest arrives in inbox.
- **Expected:**
  - Delay status moves to `ACKNOWLEDGED` and notify employee.
  - Daily Summary sends across active employees in the company.
- **Feedback:**
  > 

---

## Role Summary Notes
- **Overall Result:** 
- **Blockers / Bugs Found:** 
