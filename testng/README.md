# TaskFlow Manual Testing Suite (`testng/`)

Role-based manual testing & feedback documentation for **Web Admin Panel**, **PWA**, and **Mobile APK (`TaskFlow-live.apk`)**.

---

## Quick Setup & Environments

- **Live API Base URL:** `https://task-api.manasrai.tech/api/v1`
- **Live Swagger Docs:** `https://task-api.manasrai.tech/docs`
- **Mobile Android APK:** `../mobile-app/builds/TaskFlow-live.apk`
- **Interactive Browser Runner:** Open `testng/index.html` in any browser to check off tests, mark Pass/Fail/Blocked, type inline feedback, and export a formatted Markdown/JSON report.

---

## Test Accounts (All Passwords: `Password@123`)

| Role File | Account Email | Persona | Focus Area |
| --- | --- | --- | --- |
| [01-super-admin.md](./01-super-admin.md) | `superadmin@platform.local` | **Super Admin** | Cross-company overview, Companies, Global Users (`/users`), Platform switch |
| [02-company-admin.md](./02-company-admin.md) | `admin@acme.local` | **Company Admin** | Multi-company switch (`Acme` ↔ `Globex`), Members, Org Map, Rules/Slack, Projects, Analytics + CSV/PDF |
| [03-project-owner-manager.md](./03-project-owner-manager.md) | `manager@acme.local` | **Project Owner & Manager** | Project task/subtask CRUD, DAG Dependencies, Templates, Extensions, Delay Reviews, Unblocking |
| [04-employee.md](./04-employee.md) | `employee@acme.local` | **Employee** | My Work, Calendar + iCal, Task notes/comments/attachments, Blockers, Delay submission, Notifications |
| [05-mobile-capacitor-security.md](./05-mobile-capacitor-security.md) | All accounts | **Mobile APK / PWA / Security** | Adaptive app logo, Top/Bottom Safe Area, Comfortable default UI, Back button, Negative/RBAC checks |

---

## How to Document Feedback

1. **Interactive Mode (Recommended):** Open `testng/index.html` in Chrome/Safari -> test each role -> mark `Pass` / `Fail` / `Blocked` -> write bug/UX feedback -> click **Export Markdown Report** and save into `testng/FEEDBACK_REPORT.md`.
2. **Markdown Direct Mode:** Open any `01-*.md` to `05-*.md` file directly, check `- [x]`, update `Status:`, and fill `Feedback:`.
