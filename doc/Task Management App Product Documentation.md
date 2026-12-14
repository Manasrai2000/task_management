# Task Management App: Product Documentation
*Version 1.0  | Product & Functional Specification*
## 1. Overview
This document describes the features, roles, workflows, and business rules of a multi-company task management application. The platform lets a Super Admin onboard companies, lets company admins manage employees and projects, and lets every user create, assign, and track tasks. It also gives admins and project owners analytics on delivery performance, deadline adherence, and blocked work.
### 1.1 Goals
- Provide a single place to manage multiple companies, each with its own employees and projects.

- Make task ownership, deadlines, and dependencies visible to everyone involved.

- Give company admins objective data on who delivers on time and who regularly breaches deadlines.

- Give project owners a unified view of work across all projects they own.
### 1.2 Key Terms


| Term | Meaning |
| --- | --- |
| Super Admin | Platform-level user who creates and manages companies. |
| Company Admin | User who manages a company's employees, projects, and analytics. One person can be admin of several companies. |
| Employee | A user who belongs to a company and can be added to projects. |
| Project Owner | The user responsible for a project; has access to the project task dashboard. |
| Task | A unit of work with an assignee, deadline, notes, and comments. |
| Sub-task | A child task of a task, with the same fields as a task. |
| Blocked | A flag on a task indicating it cannot progress because of a dependency on another user. |
| Extension | A new deadline granted after the original deadline has passed. |
---
## 2. Roles and Permissions


| Capability | Super Admin | Company Admin | Project Owner | Employee |
| --- | --- | --- | --- | --- |
| Create / edit / deactivate companies | Yes | No | No | No |
| Assign company admins | Yes | No | No | No |
| Add / remove employees in a company | Yes | Yes (own companies) | No | No |
| Create projects | Yes | Yes | Yes (if permitted) | No |
| Add employees to a project | Yes | Yes | Yes (own projects) | No |
| Create tasks and sub-tasks | Yes | Yes | Yes | Yes |
| Assign tasks to anyone in the project | Yes | Yes | Yes | Yes |
| Mark own task as blocked | Yes | Yes | Yes | Yes |
| Grant deadline extensions | Yes | Yes | Yes | Assignor or project owner only |
| View personal dashboard and calendar | Yes | Yes | Yes | Yes |
| View project task dashboard | Yes | Yes | Yes (own projects) | No |
| View employee analytics and ranking | Yes | Yes (own companies) | No | Own stats only |
> **Note:** Permissions marked as configurable (for example, who may create projects) should be confirmed during design review.

---
## 3. Organization Structure
### 3.1 Companies
- Only the Super Admin can create a company.

- Each company has a name, status (active or inactive), and one or more company admins.

- Employees are added under a company. An employee record belongs to one company; if the same person works for two companies, they get a separate membership in each.
### 3.2 Company Admins
- A company can have one or more admins.

- A single user can be an admin of multiple companies. When such a user logs in, they select (or switch between) companies from a company switcher.

- All admin data (employees, projects, analytics) is scoped to the currently selected company.
### 3.3 Employees
- Added by the Super Admin or a Company Admin.

- Basic fields: name, email, role/designation, status (active or inactive).

- Deactivated employees keep their historical tasks and analytics but cannot log in or receive new tasks.
### 3.4 Projects
- Projects live inside a company. A company can have many projects.

- At creation, the creator can select employees from the company to add to the project. Members can also be added or removed later.

- One employee can be a member of multiple projects.

- Each project has an owner (project owner), a name, description, start date, and optional end date.

- Only project members can be assigned tasks in that project.
### 3.5 Reporting Structure (Managers)
Every employee reports to a manager, and that manager reviews the employee's task delay reasons (see section 4.5).

- A Company Admin (or the Super Admin) can assign a manager to each employee. The manager must be an employee of the same company.

- **Default rule:** if an employee has no manager assigned, the Company Admin is treated as that employee's manager, and delay reasons go to the Company Admin by default.

- If a company has several admins, all of them receive the review request and any one of them can acknowledge it.

- If a manager is deactivated or removed, their direct reports fall back to the Company Admin until a new manager is assigned.

- When a manager is assigned or changed, reviews still pending are routed to the new manager (recommended).

---
## 4. Task Management
### 4.1 Task Creation and Assignment
- Any project member can create a task and assign it to any other member of the same project.

- A task may be created without an assignee; in that case its status is **Unassigned**.

**Task fields**

| Field | Description | Required |
| --- | --- | --- |
| Title | Short name of the task | Yes |
| Description | Details of the work | No |
| Project | Parent project | Yes |
| Assignee | Employee responsible | No (Unassigned if empty) |
| Created by | User who created the task (auto) | Auto |
| Deadline | Due date (and optionally time) | Yes |
| Notes | Free-text notes, editable by assignee and creator | No |
| Comments | Threaded discussion with author and timestamp | No |
| Status | See section 4.3 | Auto / manual |
| Blocked flag | See section 6 | No |
| Extension history | List of all deadline changes (auto) | Auto |
| Completed at | Timestamp when marked completed (auto) | Auto |
### 4.2 Sub-tasks
- A task can have multiple sub-tasks.

- Each sub-task has its own assignee, deadline, notes, comments, and status.

- A sub-task deadline cannot be later than its parent task's deadline (recommended validation).

- A parent task cannot be marked **Completed** until all its sub-tasks are completed (recommended rule).
### 4.3 Task Statuses


| Status | Meaning | How it is set |
| --- | --- | --- |
| Unassigned | Task has no assignee | Automatically when no assignee is set |
| In Progress | Task is assigned and being worked on | Automatically on assignment; assignee can confirm |
| Completed | Work is finished | Manually by assignee (or owner) |
| Delayed | Deadline has passed and the task is not completed | Automatically by the system |
**Status transitions**

1. Unassigned to In Progress: when an assignee is added.

2. In Progress to Completed: when the assignee marks it done.

3. In Progress to Delayed: automatically when the current time passes the original deadline and the task is not completed.

4. Delayed to Completed: when the assignee finally completes it. The task keeps its "delayed" classification for analytics (see section 5.3).

5. Any status to Unassigned: if the assignee is removed.

> **Important:** Blocked is not a status. It is a flag with a reason that sits on top of the task's status (see section 6), so a task can be both In Progress and Blocked, or both Delayed and Blocked.
### 4.4 Deadlines and Extensions
- Each task and sub-task has a deadline.

- Once the deadline has passed, the task is marked **Delayed**.

- After a task is delayed, one or more extensions can be granted. Each extension sets a new deadline and records who granted it, when, and an optional reason.

- **Extensions never remove the delayed classification.** A task that missed its original deadline is counted as delayed in all analytics, even if it is later completed within an extended deadline.

- The task shows both the **original deadline** and the **current (extended) deadline**.
### 4.5 Delay Reasons and Manager Acknowledgement
When a task is Delayed, the assignee can record why, and the assignee's manager reviews that reason and acknowledges it, optionally with a comment.

**Workflow**

1. The task becomes Delayed after its original deadline passes.

2. The assignee sees an **Add delay reason** option on the task (and on their dashboard next to delayed tasks) and writes the reason.

3. The reason is sent to the assignee's manager (or to the Company Admin if no manager is assigned; see section 3.5). The manager is notified, and the task appears in their review queue.

4. The manager reads the reason and clicks **Acknowledge / Approve**. They can add a comment, for example to accept the explanation, ask for a faster turnaround, or give guidance.

5. The assignee is notified of the acknowledgement and can read the manager's comment on the task.

**Delay reason fields**

| Field | Description |
| --- | --- |
| Reason | Free text written by the assignee |
| Submitted by / at | Assignee and timestamp (auto) |
| Review status | Pending Review or Acknowledged |
| Reviewed by / at | Manager (or Company Admin) and timestamp (auto) |
| Manager comment | Optional text added while acknowledging |
**Rules**

- A delay reason can only be added when a task is Delayed. It applies to the task or sub-task on which it is entered.

- If the task receives further extensions, the assignee can add a new reason; each reason is kept as a separate entry in the task history, with its own review status.

- The manager's review queue shows the employee, task, project, original deadline, days overdue, the reason, and whether the task is also flagged Blocked.

- Reasons and manager comments are visible to the assignee, the manager, the project owner, and Company Admins.

- Acknowledging a reason does **not** change the task's delayed classification, so it does not alter the analytics in section 5.

- Delay reasons and review status are shown in the employee's task history and can be viewed by Company Admins alongside the employee analytics.

> **Assumptions to confirm:** (1) adding a reason is optional for the employee, though tasks with no reason can be shown to the manager as "No reason provided"; (2) the manager can only acknowledge, not reject; (3) a rejection or "request more information" action could be added if needed.

---
## 5. Analytics and Ranking (Company Admin)
Analytics are available to Company Admins for all employees in their company, with filters for project and date range.
### 5.1 Overdue Pending Tasks
A report listing employees with the highest number of **pending tasks whose deadlines have already passed**.

- Columns: employee, number of overdue pending tasks, oldest overdue task, average days overdue.

- Default sort: highest overdue count first.

- Click-through to the list of the employee's overdue tasks.

- Counts are based on the **original deadline**, so extensions do not hide overdue work.
### 5.2 Employee Performance Metrics
For each employee, the system calculates the following percentages across completed and delayed tasks in the selected period.

| Metric | Definition |
| --- | --- |
| % Completed before time | Tasks completed earlier than the early-completion threshold before the original deadline |
| % Completed on time | Tasks completed after the early threshold but on or before the original deadline |
| % Delayed | Tasks that missed the original deadline (whether still pending or completed late, including those with extensions) |
**Formulas**

- Total tasks considered = tasks that are Completed or Delayed in the period.

- % Completed before time = (early completions / total tasks) x 100

- % Completed on time = (on-time completions / total tasks) x 100

- % Delayed = (delayed tasks / total tasks) x 100

- The three percentages add up to 100%.

> **Assumption to confirm:** The request distinguishes "before time" from "on time". This document assumes a configurable early-completion threshold (for example, completed at least 24 hours before the deadline counts as "before time"). The default threshold should be agreed with stakeholders.
### 5.3 Delay Rules (Summary)
1. A task is delayed if it is not completed by its **original** deadline.

2. Granting an extension does not change the delayed flag.

3. Completing a delayed task does not clear the delayed flag.

4. Time spent in a Blocked state may be shown alongside delay data so admins can see delays that were caused by dependencies (recommended; see section 6.4).
### 5.4 Overall Employee Ranking
A company-wide leaderboard showing who consistently delivers on time and who frequently breaches deadlines.

- Ranks all active employees in the company.

- Based on a **timeliness score** derived from the percentages in section 5.2.

- Can be filtered by project and time period (last 30 days, quarter, year, custom).

- Shows both ends: top performers and employees with the most breaches.

**Suggested scoring formula (configurable)**

> Timeliness score = (% completed before time x 1.0) + (% completed on time x 0.7) - (% delayed x 1.0)

Ties are broken by total tasks completed, then by fewer currently overdue tasks. A minimum task count (for example, 5 tasks in the period) is recommended before an employee is ranked, to avoid unfair rankings based on very few tasks.

---
## 6. Blocked Tasks and Dependencies
When a user's task cannot progress because it depends on someone else, they can flag it as blocked.
### 6.1 Marking a Task as Blocked
1. The assignee opens the task and selects **Mark as Blocked**.

2. They must provide a **reason** (mandatory).

3. They must **tag the user** who is blocking them (mandatory). The tagged user must be a member of the same project.

4. The task is flagged as blocked, with the time, reason, and blocking user recorded.
### 6.2 Visibility for the Blocking User
- The tagged user is notified (in-app, and email if enabled).

- The blocked task appears on the tagged user's personal dashboard in a dedicated **"Blocking others"** section, along with the reason and who is waiting.

- The blocking user can comment on the task and can resolve the blocker.
### 6.3 Unblocking
- The blocked flag is removed when the blocking user marks the dependency resolved, or when the assignee manually unblocks it.

- The blocked period (start and end) is stored in the task history.
### 6.4 Interaction with Deadlines
- Blocking a task does not pause the deadline. The task can still become Delayed.

- Delayed tasks that were also blocked are highlighted in the project dashboard and analytics so admins can distinguish dependency-driven delays from individual delays.

---
## 7. Dashboards
### 7.1 Personal Dashboard (every user)
Each user sees a personalised dashboard containing:

- **My tasks:** all tasks assigned to the user, with status, project, and deadline.

- **Upcoming deadlines:** tasks due today, this week, and later.

- **Overdue / Delayed tasks:** highlighted at the top.

- **Blocking others:** tasks of other users that have been blocked and tagged to this user (see section 6.2).

- **My blocked tasks:** the user's own tasks currently flagged as blocked.

- Filters by project, status, and deadline range.
### 7.2 Calendar View
- Month, week, and day views showing the user's task and sub-task deadlines.

- Colour coding by status (for example, In Progress, Completed, Delayed) and an icon for blocked tasks.

- Clicking an item opens the task details.

- Extended deadlines show the current deadline on the calendar, with the original deadline visible in the task details.
### 7.3 Project Task Dashboard (Project Owners)
An overall task dashboard available to project owners.

- **Unified view:** if a user owns multiple projects, the dashboard shows tasks from all of them in one place.

- **Filters:**

  - **Project-wise:** select one or more projects.

  - **Blocked tasks:** show only tasks flagged as blocked.

  - **Delayed tasks:** show only delayed tasks.

- Additional recommended filters: assignee, status, deadline range.

- Summary counts at the top: total, Unassigned, In Progress, Completed, Delayed, and Blocked.

- Each row shows task, project, assignee, current deadline, original deadline, status, and blocked indicator.

---
## 8. Notifications (Recommended)


| Event | Recipient |
| --- | --- |
| Task assigned or reassigned | New assignee |
| Comment added | Assignee, creator, and mentioned users |
| Deadline approaching (for example, 24 hours before) | Assignee |
| Task becomes Delayed | Assignee, project owner |
| Deadline extended | Assignee |
| Task marked as blocked | Tagged blocking user, project owner |
| Blocker resolved | Blocked assignee |
---
## 9. Key Workflows
### 9.1 Onboarding a Company
1. Super Admin creates the company.

2. Super Admin assigns one or more Company Admins (existing or new users).

3. Company Admin adds employees.

4. Company Admin (or Project Owner) creates projects and adds employees to each project.
### 9.2 Task Lifecycle
1. A project member creates a task with a deadline and assigns it (or leaves it Unassigned).

2. The assignee works on the task, adds notes and comments, and may create sub-tasks.

3. If dependent on someone else, the assignee marks the task as Blocked with a reason and tags the user.

4. If the deadline passes, the system marks the task Delayed. Extensions may be granted, but the task remains Delayed for analytics.

5. The assignee marks the task Completed. Completion time is recorded for analytics.

---
## 10. Business Rules Summary
1. Only the Super Admin can create companies.

2. A user can be admin of multiple companies; data is always scoped to the selected company.

3. An employee can belong to multiple projects within a company.

4. Tasks can only be assigned to members of the task's project.

5. Statuses are exactly: Unassigned, In Progress, Completed, Delayed.

6. Blocked is a flag, not a status, and requires a reason and a tagged user.

7. A task is Delayed once its original deadline passes without completion.

8. Extensions can be granted multiple times but never remove the delayed classification.

9. Analytics always use the original deadline.

10. Sub-task deadlines should not exceed the parent task deadline.

---
## 11. FAQ
1. What is the early-completion threshold that separates "completed before time" from "completed on time"? à To be completed 24hrs before the deadline

2. Who is allowed to grant extensions? à The task creator, the project owner & the company admin

3. Can a project have multiple owners? à Yes

4. Should an employee be able to see the ranking of others, or only their own position? à No, all analytics to be restricted only to company & Super admin

5. Should the timeliness score weights in section 5.4 be configurable per company? à Yes

6. Are notifications in-app only, or also email? à Only In-App, Daily Task Summary Report to all employees

7. Should deadlines support time of day and time zones, or dates only? à Both Date & Time

8. For Super Admin in Mobile app, He should be able to switch companies easily. à Yes

---
## 12. Future Enhancements
- Task dependencies between tasks (not just manual blocking).

- Recurring tasks and task templates.

- File attachments on tasks and comments.

- Exportable reports (CSV, PDF) for analytics.

- Integrations with Slack, email, and calendar tools.
