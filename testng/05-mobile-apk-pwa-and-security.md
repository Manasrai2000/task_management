# Suite 05 — Mobile APK, PWA, Design System & Security Test Checklist

- **Target APK:** `mobile-app/builds/TaskFlow-live.apk` (`com.taskflow.workspace`)
- **Live API:** `https://task-api.manasrai.tech/api/v1`
- **Tester:** _[Your Name]_ | **Phone Model & OS:** _[e.g. Pixel 8 Android 15 / iPhone iOS 18]_ | **Date:** _[YYYY-MM-DD]_

---

## Test Cases

### `MB-01` — App Install, Adaptive Icon & Splash Screen (APK)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Install `TaskFlow-live.apk` on an Android device/emulator.
  2. Inspect app icon on Home Screen and App Drawer (circle/squircle launcher mask).
  3. Launch app cold -> observe splash screen and transition to Login / Dashboard.
- **Expected:**
  - Displays crisp **TaskFlow white 3×3 emblem on `#0158ff` blue** adaptive icon (NOT Capacitor's stock logo, no unwanted border/cropping).
  - Splash screen shows cleanly on `#f8fafc` background and auto-hides smoothly.
- **Feedback:**
  > 

---

### `MB-02` — Top & Bottom Safe Area Insets (Notch / Camera Cutout / Gesture Bar)
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open `/login` on a phone with notch / punch-hole camera and bottom gesture navigation bar -> check top/bottom spacing.
  2. Sign in -> inspect TopBar (`Menu`, Logo, `Company Switcher`, `Bell`, `Avatar`) against status bar clock/battery icons.
  3. Inspect bottom navigation (`My Work`, `Tasks`, `Calendar`, `Alerts`, `More`) above Android gesture bar / iOS home indicator.
  4. Open the Left **Menu Drawer** (`More` or Hamburger) -> verify top logo & bottom `Close (X)` / footer never clip under status bar or gesture bar.
  5. Scroll to bottom of long pages (`/tasks`, `/my-work`, `/company-settings`) and verify `Sonner` toast popups don't cover bottom tabs cleanly.
- **Expected:**
  - Status bar icons are readable (`Style.Light` dark icons on white surface) with full safe-area clearance top & bottom.
  - Last card/item in scroll list is never hidden behind `MobileBottomNav`.
- **Feedback:**
  > 

---

### `MB-03` — Comfortable Default Design System UI Scale
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Fresh install / clear site data -> open the app without visiting `/design-system`.
  2. Check visual breathing room, font size (`14px` base), button touch height (`34px`), input height (`36px`), card padding (`18px`/`14px`), and topbar height (`52px`).
  3. Open `/design-system` -> verify **Comfortable** matches default spacing and switching to `Compact` / `Reset` works live.
- **Expected:**
  - App launches out-of-the-box in the **Comfortable** preset with generous mobile touch targets and readable text.
- **Feedback:**
  > 

---

### `MB-04` — Mobile-First Pages, 4-Tab Bottom Nav & Back Button
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Use **Bottom Tab Navigation** (4 tabs: `My Work`, `Tasks`, `Calendar`, `Alerts` — verify `More` is removed; full menu opens from TopBar).
  2. On `/projects`: tap a Project to verify **Project Tasks + Analytics Summary** modal opens cleanly on mobile.
  3. On `/calendar`: check Mobile Month dot-grid -> tap dates -> verify **Selected Day Agenda** updates cleanly below; switch to **Week** stacked cards.
  4. On `/tasks`: verify mobile card layout, expand/collapse sub-tasks, open Task Detail modal (`90dvh` scrollable).
  5. On Android phone, press **Hardware Back Button** from `/tasks` or inside a modal/sub-route, and again from root screen.
- **Expected:**
  - Back button navigates history cleanly before exiting on root.
  - All filters, modals, and forms wrap cleanly with zero horizontal page overflow.
- **Feedback:**
  > 

---

### `MB-05` — PWA Installability & Live API Auth Lifecycle
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Open Admin Panel URL in mobile Chrome / Safari -> test **Install Mobile App** / **Add to Home Screen** (check `/settings` -> Mobile App PWA card).
  2. Sign in and confirm network calls go to `https://task-api.manasrai.tech/api/v1` (no `localhost` failures).
  3. Kill app / reopen app -> confirm session stays logged in via persisted JWT + refresh rotation.
  4. Test **Sign out all devices** from User Menu.
- **Expected:**
  - App persists auth cleanly across cold restarts and connects reliably to live API over HTTPS.
- **Feedback:**
  > 

---

### `MB-06` — Negative / Security & Multi-Tenant Edge Cases
- [ ] **Status:** Pending / Pass / Fail / Blocked
- **Steps:**
  1. Try wrong password (`5+` bad attempts / rate-limit test check on `/login`) -> clean error banner shown.
  2. Switch active company as `Alice Admin` between `Acme Corp` and `Globex Inc` cleanly without stale tasks/members bleeding across views.
  3. Try completing a parent task with incomplete sub-tasks or incomplete prerequisite DAG dependencies -> clean error toast shown.
- **Expected:**
  - Zero cross-tenant data leakage; clean toast/banner error handling everywhere.
- **Feedback:**
  > 

---

## Suite Summary Notes
- **Overall Result:** 
- **Blockers / Bugs Found:** 
