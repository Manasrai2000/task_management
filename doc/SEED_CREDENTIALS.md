# Seeded Login Credentials (Admin Panel & Mobile App)

Generated from [backend/prisma/seed.ts](backend/prisma/seed.ts).
All seeded accounts use the same initial password: **`Password@123`**

---

## 1. Quick Credentials Table

| Full Name | Email | Password | Platform Role | Company & Role | Designation | Reporting Manager | Timezone |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Platform Super Admin | `superadmin@platform.local` | `Password@123` | **Super Admin** (`isSuperAdmin: true`) | Accesses all companies (`Acme Corp`, `Globex Inc`) | — | — | `UTC` |
| Alice Admin | `admin@acme.local` | `Password@123` | Standard User | **Acme Corp** (`COMPANY_ADMIN`) & **Globex Inc** (`COMPANY_ADMIN`) | `Head of Operations` (Acme) / `Advisory Admin` (Globex) | — | `Asia/Kolkata` |
| Bob Manager | `manager@acme.local` | `Password@123` | Standard User | **Acme Corp** (`EMPLOYEE`) | `Engineering Manager` | Company Admin (Default) | `Asia/Kolkata` |
| Charlie Employee | `employee@acme.local` | `Password@123` | Standard User | **Acme Corp** (`EMPLOYEE`) | `Backend Engineer` | Bob Manager (`manager@acme.local`) | `Asia/Kolkata` |

---

## 2. Seeded Companies

| Company Name | Slug | Status | Seeded Members |
| --- | --- | --- | --- |
| **Acme Corp** | `acme-corp` | `ACTIVE` | Alice Admin (`COMPANY_ADMIN`), Bob Manager (`EMPLOYEE`), Charlie Employee (`EMPLOYEE`) |
| **Globex Inc** | `globex-inc` | `ACTIVE` | Alice Admin (`COMPANY_ADMIN`) |

---

## 3. How to Use in **Admin Panel** (`admin-panel/`)

- **Login URL:** `http://localhost:3001/login`
- **Backend API Base:** `http://localhost:3000/api/v1` (Swagger UI: `http://localhost:3000/docs`)

| Test Scenario | Recommended Account | What You Can Test |
| --- | --- | --- |
| **Platform / Super Admin** | `superadmin@platform.local` | Create & deactivate companies, assign Company Admins, switch across all companies in the topbar, manage members, view RBAC matrix (`/roles`), customize tokens (`/design-system`). |
| **Multi-Company Admin** | `admin@acme.local` | Switch between **Acme Corp** and **Globex Inc** via the topbar Company Switcher, add/deactivate employees, assign reporting managers. (`Companies` page is hidden/restricted to Super Admin.) |
| **Manager / Employee View** | `manager@acme.local` or `employee@acme.local` | View personal memberships, reporting line (`Bob Manager` -> `Charlie Employee`), and restricted capability set (no company/member management). |

---

## 4. How to Use in **Mobile App** (`mobile-app/`)

- **Login Endpoint:** `POST /api/v1/auth/login`
- **Profile & Active Company Endpoint:** `GET /api/v1/auth/me`
- **Switch Company Endpoint:** `POST /api/v1/auth/switch-company`
- **Token Refresh Endpoint:** `POST /api/v1/auth/refresh`
- **Multi-Tenant Header:** Pass `x-company-id: <companyId>` on company-scoped requests.

| Mobile Persona | Recommended Account | What It Validates on Mobile |
| --- | --- | --- |
| **Super Admin (Company Switcher)** | `superadmin@platform.local` | Mobile company switcher across `Acme Corp` and `Globex Inc` (`POST /auth/switch-company`) without re-authenticating. |
| **Multi-Company Admin** | `admin@acme.local` | Switching between `Acme Corp` and `Globex Inc` memberships returned in `user.memberships` at login. |
| **Team Manager** | `manager@acme.local` | Manager account in `Acme Corp` with direct report `Charlie Employee`. |
| **Employee** | `employee@acme.local` | Standard employee profile on login showing `manager: { fullName: "Bob Manager", ... }`. |

---

## 5. Re-running the Seed Command

```bash
cd backend
npm run prisma:seed
```
