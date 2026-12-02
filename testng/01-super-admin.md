# Role 01 — Super Admin Manual Test Checklist

- **Test Account:** `superadmin@platform.local` / `Password@123`
- **Platform Privilege:** `isSuperAdmin: true` (Cross-company access without explicit membership)
- **Tester:** _[Your Name]_ | **Device / Browser:** _[e.g. Android APK / Desktop Chrome]_ | **Date:** _[YYYY-MM-DD]_

---

## Test Cases

### `SA-01` — Login & Cross-Company Platform Overview (`/`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open `/login` and sign in with `superadmin@platform.local` / `Password@123`.
  2. Inspect the `/` Overview screen.
- **Expected:**
  - Lands on `/` without errors.
  - Displays **Super Admin Cross-Company Platform Summary** cards (`Total Companies >= 2`, `Platform Users`, `Total Projects`, `Total Tasks`, `Delayed / Blocked`).
  - Shows clickable **Tenant Health Matrix** listing `Acme Corp` and `Globex Inc`.
- **Feedback:**
  > 

---

### `SA-02` — Seamless Company Switcher (`/companies` & TopBar Switcher)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Click the Company Switcher in the TopBar (or inside mobile Drawer -> Active Company).
  2. Switch from `Acme Corp` to `Globex Inc`, then back to `Acme Corp`.
  3. Repeat from Tenant Health Matrix on `/`.
- **Expected:**
  - Switches tenant context immediately without logging out (`POST /auth/switch-company`).
  - Projects, Members, and Tasks pages immediately scope to the selected company.
- **Feedback:**
  > 

---

### `SA-03` — Companies CRUD & Admin Assignment (`/companies`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Navigate to `/companies`.
  2. Click **New Company**, create `"Test Studio"` (`slug: test-studio`).
  3. Click **Edit** to rename it, then click **Admin** and assign `newadmin@test.local` (or promote an existing user) as `COMPANY_ADMIN`.
  4. Toggle status `ACTIVE` <-> `INACTIVE` and verify.
- **Expected:**
  - Company is created, slug validates cleanly, and assigned Company Admin can log in and see that company.
  - Non-Super Admin accounts cannot open `/companies`.
- **Feedback:**
  > 

---

### `SA-04` — Global Users Governance (`/users`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Navigate to `/users` (Sidebar -> `Global Users`).
  2. Search for `Charlie Employee` (`employee@acme.local`).
  3. Inspect multi-company memberships badge list (`Alice Admin` should show both `Acme Corp` and `Globex Inc`).
  4. Toggle global `Status` (`INACTIVE` -> verify login fails with 401 -> toggle back `ACTIVE`) and verify self-protection on `Platform Super Admin` row (no self-revoke/self-deactivate button).
- **Expected:**
  - All platform users list with memberships, last login, and global status controls.
  - Reactivating restores login access cleanly.
- **Feedback:**
  > 

---

### `SA-05` — Super Admin Override Across Company Modules (`/members`, `/analytics`, `/company-settings`)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Switch active company to `Acme Corp`.
  2. Open `/members` -> test `Make Admin` / `Make Employee` role toggle.
  3. Open `/analytics` -> verify Leaderboard, Performance %, Overdue Pending load cleanly.
  4. Open `/company-settings` -> verify settings save cleanly under Super Admin override.
- **Expected:**
  - Super Admin can operate any company-admin route via `x-company-id` without 403 Forbidden.
- **Feedback:**
  > 

---

## Role Summary Notes
- **Overall Result:** 
- **Blockers / Bugs Found:** 
