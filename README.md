# SmartRoster Ops — Smart Roster Management System

A constraint-driven monthly roster generation, coverage validation, and dynamic change-handling web application built for multi-brand D2C operations teams.

---

## Quick Start & Local Setup

### Prerequisites
- **Node.js** v20+ (tested on Node.js v26.14.0)
- **npm**

### Setup Steps
```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Generate Prisma Client, push SQLite schema, and seed realistic sample data
npx prisma generate
npx prisma db push
npm run db:seed

# 4. Run automated scheduling & constraint tests
npm test

# 5. Start development server (or production build)
npm run dev
# Production: npm run build && npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables (`.env.example`)
- `DATABASE_URL` — Defaults to `file:./dev.db` (SQLite). Schema uses portable string-backed enums so switching Prisma's `provider` to `postgresql` works cleanly for Neon / Supabase / Render / Railway deployments.
- `GEMINI_API_KEY` / `OPENAI_API_KEY` *(Optional)* — Enables LLM-generated natural-language summaries in the **AI Conflict Advisor**. When omitted, the app automatically uses its built-in deterministic conflict analyzer.

---

## Pre-Seeded Sample Dataset

The seed script (`prisma/seed.ts`) populates a realistic multi-pod operations org for **December 2026**:
- **30 Employees** across **3 Operational Pods** (*Pod Alpha*, *Pod Beta*, *Pod Gamma*):
  - `3` Pod Leads (oversight + escalation cover)
  - `6` Cross-Brand Floaters across `Morning`, `General`, and `Evening` shifts
  - `21` Operations Specialists (including cross-brand specialists splitting `0.5 + 0.5` FTE capacity)
- **15 Fictional D2C Brands** matching the required staffing distribution:
  - **12 Single-Resource Brands (80%)**: 1 dedicated owner handling all processes for the brand (`GlowHerb`, `PureVeda`, `SkinCraft`, `LumiCare`, `ZestLeaf`, `ThreadCraft`, `UrbanLoom`, `SoleStride`, `KnitCo`, `DrapeHouse`, `VoltFuel`, `NutriPulse`).
  - **3 Multi-Resource Brands (20%)**:
    - *Velora Skin*: 3 specialists handling split processes (`CS` = 365-day, `ACC` = daily ex-PH, `NDR` = Mon–Sat ex-PH).
    - *Kinetix Gear*: 2 specialists sharing `CS` (365-day, `minStaffing = 1`, **Monday override = 2**) + 1 specialist handling `ACC` & `RETENTION`.
    - *Aura Botanics*: 2 specialists sharing `CS` + 1 handling `NDR`.
- **4 Core Processes**: `CS`, `ACC`, `RETENTION`, `NDR` (extensible via UI).
- **Public Holidays & Leaves**: 2 Global Public Holidays (`2026-12-25` with a brand-specific override on `PureVeda`, `2026-12-31`), pre-seeded planned leaves, and Comp-Off redemptions.

---

## Approach Note

The central design principle of **SmartRoster Ops** is separating **Brand/Process Operating Calendars** from **Individual Employee Schedules** and placing a **pure, deterministic constraint engine** (`src/lib/engine/`) at the heart of every workflow. Rather than treating scheduling as a visual spreadsheet, every monthly generation, manual cell edit, weekly-off swap, and mid-month leave change runs through the exact same validation pipeline (`validateRoster`), distinguishing mandatory hard constraints (zero coverage, understaffing, shift incompatibilities, capacity overloads, consecutive-day limits, missing weekly offs, cross-brand cascades) from soft preferences (preferred weekly-off weekdays, fair Sunday rotation). Whenever constraints conflict, the system surfaces the exact root cause and ranks eligible Pod Lead/Floater backup candidates for one-click or automated resolution.

---

## Tell Us How You Think (Section 8)

### 1. How did you model employees, brands, processes, pods, and their relationships?
- **`Pod` → `Employee` & `Brand`**: Each operational pod groups ~10 employees and 5 brands under a designated `leadEmployeeId`.
- **`Brand` × `Process` → `BrandProcessRule`**: Instead of attaching an operating calendar to a brand as a whole, operating rules live on the `(brandId, processId)` pair (`365_DAYS`, `DAILY_EXCEPT_PH`, `MON_SAT_EXCEPT_PH`, `CUSTOM_DAYS`, `shiftSlot`, `minStaffingDefault`, plus day-of-week and specific-date staffing overrides). This allows `Velora Skin` to run `CS` 365 days/year while running `NDR` Mon–Sat excluding public holidays.
- **`Employee` ↔ `BrandProcessRule` → `ResourceAllocation`**: Models primary vs. secondary (`isPrimary`) ownership, `shiftSlot` (`MORNING`, `GENERAL`, `EVENING`), and fractional `capacityWeight` (summing to `1.0` across a dedicated brand owner's processes, or `0.5 + 0.5` for cross-brand specialists).
- **Monthly Snapshots (`Roster` → `RosterEntry` & `RosterConflict`)**: Each daily entry stores `dayStatus` plus a snapshot of active assignments (`assignmentsJson`), allowing historical rosters to remain auditable even if master allocations evolve later.

### 2. How does your system generate a roster and determine whether it satisfies the required constraints?
Generation (`generateMonthlyRoster` in `src/lib/engine/generator.ts`) runs in five deterministic passes:
1. **Hard Locks:** Applies `APPROVED` leaves, comp-offs, and unavailability, plus `PUBLIC_HOLIDAY` closures for employees whose assigned brands are all closed on that holiday.
2. **Coverage-Aware Weekly-Off Placement:** Partitions the month into 7-day cycles and scores every candidate rest day per employee (Specialists first, then Pod Leads, then Floaters):
   - Zero-impact days (where all assigned brands are closed, e.g., Sundays on `MON_SAT_EXCEPT_PH` brands) receive `+1000`.
   - Multi-resource days where remaining peers still satisfy `minRequired` receive `+500` (naturally staggering peer offs).
   - Single-resource operating days receive `-800` so gaps are minimized.
   - Consecutive-day safety (`<= maxConsecutiveDays`), fair Sunday rotation (`+150` adjusted by prior Sunday offs), and soft preferences (`+80`) break ties.
3. **Optional Backup Auto-Assignment:** When `autoAssignBackups` is enabled, uncovered/understaffed slots are matched with eligible Floaters/Pod Leads using weighted scoring.
4. **Comp-Off Accrual:** Employees working on a global public holiday automatically accrue `+1` credit in `CompOffLedger`.
5. **Validation Pass (`validateRoster`):** Evaluates all 8 Hard Constraints (`ERROR`) and 2 Soft Constraints (`WARNING`) against the generated matrix and produces per-rule daily `coverageMatrix` records.

### 3. How did you handle the difference between single-resource brands and brands with multiple employees?
- **Single-resource brands** tie all processes of a brand to one employee whose `capacityWeight`s sum to `1.0`. On closed days (e.g., Sundays on `MON_SAT_EXCEPT_PH`), the employee gets their weekly off with zero gap. On `365_DAYS` brands, taking a weekly off inevitably leaves the brand uncovered unless a Floater/Pod Lead steps in—so the engine either surfaces the exact gap with ranked backups or assigns a Floater when `autoAssignBackups` is enabled.
- **Multi-resource brands** assign multiple employees to distinct processes (`Velora Skin`) or the same shared process (`Kinetix Gear CS`, `Aura Botanics CS`). During weekly-off placement, the generator inspects *remaining working co-owners* per rule-day—so shared-process employees automatically stagger their weekly offs, and `validateRoster` evaluates each process independently against its daily `minRequired` headcount.

### 4. What happens when an employee manages all processes for a brand but is unavailable on a required working day?
In both initial generation and post-generation `applyMidMonthChange` (**Scenario A**):
1. All processes owned by that employee on that date drop to `0` actual headcount.
2. `validateRoster` emits `UNCOVERED_REQUIRED_DAY` (and `LEAVE_COVERAGE_CONFLICT` if caused by leave/unavailability) for every affected process.
3. `recommendBackupsForRuleDate` filters active staff who are not off/on leave, have compatible shifts, remain within `dailyCapacity` and `maxConsecutiveDays`, and ranks candidates (prioritizing `FLOATER`s, same-pod members, pre-trained secondary backups, `POD_LEAD`s, and lowest monthly backup load).
4. The Operations Manager sees the gap and can resolve it in one click (or enable auto-heal).

### 5. How does your system handle conflicting requirements or insufficient staffing?
It **never silently drops a constraint or hides a broken schedule**:
- **Hard vs. Soft Hierarchy:** Mandatory client coverage (`ERROR`) overrides soft weekly-off preferences (`WARNING` — `PREFERENCE_OVERRIDDEN`).
- **Pre-Publish Gate:** A roster with remaining `ERROR` conflicts cannot be accidentally published without explicit confirmation.
- **Cross-Brand Cascade Detection:** If one cross-brand employee's absence creates gaps across `>= 2` brands simultaneously, `CROSS_BRAND_CASCADE` highlights the multi-account blast radius.

### 6. Which parts of the process did you automate, and which did you leave under human control? Why?
- **Automated:** Calendar/holiday evaluation, cycle-based weekly-off optimization, staggered off coordination, Comp-Off accrual, exhaustive constraint validation, cross-brand cascade detection, and ranked backup candidate scoring.
- **Human Control:** Finalizing/publishing rosters with unresolved gaps, manual cell overrides and peer weekly-off swaps (backed by live conflict-delta previews), choosing whether to auto-assign backups vs. review gaps manually, and approving mid-month leaves. Operational exceptions often involve client context (e.g., SLA tolerance or temporary escalation priority) that software shouldn't override silently.

### 7. If the company doubled its team and brand count, what would you change about your solution?
1. **Database & Persistence:** Switch Prisma from SQLite to managed **PostgreSQL** with connection pooling and bulk `createMany` / batch updates for `RosterEntry` writes (60+ employees × 31 days = ~1,860+ rows per roster).
2. **Solver Scalability:** Replace greedy cycle scoring with an **Integer Linear Programming / CP-SAT solver** (e.g., OR-Tools microservice) when cross-brand fractional dependencies and multi-shift constraints grow dense, and run generation as an async background job with progress events.
3. **UI Virtualization:** Virtualize table rows/columns in `CompanyWideView` and paginate/filter server-side by Pod so rendering stays instant at 100+ staff.

### 8. If you had one additional week to work on this, what would you improve first?
1. **Cross-Month Rolling Continuity:** Read the final 6 days of the *previous* month's roster when generating the next month so consecutive working-day streaks (`<= 6`) and Sunday fairness are enforced seamlessly across month boundaries.
2. **Multi-Day Fair Swap Optimizer:** Automatically propose 2-step or 3-step swap chains (not just direct backup assignments) when resolving mid-month leave conflicts.
3. **Audit History & Role Permissions:** Persist immutable change logs on every manual edit/publish action and add real SSO/auth with Pod Lead approval sign-offs.

---
