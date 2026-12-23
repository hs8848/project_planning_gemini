# Implementation Plan — Project Planning Application

> **Status:** Draft — awaiting user review and explicit go-ahead before building.
> **Source Requirements:** [`AGENTS.md`](../AGENTS.md) and [`docs/PLAN.md`](./PLAN.md)
> **Sample Inputs Inspected:** [`inputs/sample_inputs/Capacity.csv`](../inputs/sample_inputs/Capacity.csv), [`inputs/sample_inputs/Feature_Estimates.csv`](../inputs/sample_inputs/Feature_Estimates.csv)

---

## 1. Architecture & Technology Stack

Per `AGENTS.md`, the application uses **Node.js** and **Python**, with dedicated **start/stop scripts** and **≥80% unit test coverage**.

| Layer | Technology | Purpose |
|---|---|---|
| **Backend API** | Python 3.14, FastAPI, Uvicorn, Pydantic | Auth, CSV parsing/validation, sprint extension, project JSON persistence, REST API |
| **Frontend UI** | Node.js 24, React, TypeScript, Vite | Single-page application with tabs, drag-and-drop planning board, light/dark theme |
| **Drag & Drop** | `@dnd-kit/core` | Accessible drag-and-drop with auto-scrolling across scrollable Plan & Tasks panels |
| **Styling** | CSS Custom Properties / Tailwind CSS | Charcoal, Slate Grey, Dark Grey, Orange & Pale Orange palette + Light/Dark mode |
| **Backend Tests** | `pytest`, `pytest-cov`, `httpx` | Unit & API tests enforcing `>= 80%` coverage |
| **Frontend Tests** | `vitest`, `@testing-library/react`, `@vitest/coverage-v8` | Unit & component tests enforcing `>= 80%` coverage |
| **Lifecycle Scripts** | `scripts/start.ps1` / `scripts/stop.ps1` | Windows PowerShell scripts to start/stop backend & frontend cleanly with PID tracking |

### Proposed Repository Layout

```text
project_planning_gemini/
├── AGENTS.md
├── docs/
│   ├── PLAN.md
│   └── IMPLEMENTATION_PLAN.md
├── inputs/sample_inputs/
│   ├── Capacity.csv
│   └── Feature_Estimates.csv
├── data/
│   └── projects/                 # Server-side saved project JSON files (gitignored)
├── backend/
│   ├── app/
│   │   ├── main.py               # FastAPI entry point & CORS
│   │   ├── auth.py               # Default login/logout session handling
│   │   ├── models.py             # Pydantic schemas (Project, Sprint, Feature, Allocation)
│   │   ├── csv_parser.py         # Capacity & Estimates CSV parsing + header detection
│   │   ├── planner_service.py    # Allocation, deallocation, totals, surplus/deficit
│   │   └── storage.py            # JSON read/write/list/import/export in data/projects/
│   ├── tests/
│   │   ├── test_auth.py
│   │   ├── test_csv_parser.py
│   │   ├── test_planner_service.py
│   │   ├── test_storage.py
│   │   └── test_api.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.ts         # Typed REST client
│   │   ├── context/              # AuthContext, ThemeContext, ProjectContext
│   │   ├── components/
│   │   │   ├── Header.tsx        # Project name, switcher, theme toggle, save, logout
│   │   │   ├── LoginPage.tsx
│   │   │   ├── HomePage.tsx      # Create new project / open saved project
│   │   │   ├── PlanTab.tsx       # Split view: Plan board + Tasks panel
│   │   │   ├── SprintCard.tsx    # Sprint rows, drop zones (BA/Dev/QA), summary footers
│   │   │   ├── TaskCard.tsx      # Draggable Feature card showing remaining SP
│   │   │   ├── CapacityTab.tsx   # CSV upload + full-year capacity table
│   │   │   └── EstimatesTab.tsx  # CSV upload + feature estimates table
│   │   ├── utils/
│   │   │   ├── formatters.ts     # dd-mmm-yy dates & S-xxx sprint IDs
│   │   │   └── calculations.ts   # Client-side derived totals & surplus/deficit
│   │   ├── styles/theme.css      # Light (default) & Dark mode tokens
│   │   └── App.tsx
│   ├── tests/                    # Vitest unit & component tests
│   └── package.json
└── scripts/
    ├── start.ps1
    └── stop.ps1
```

---

## 2. Core Data Model (JSON Persistence Format)

Each project saves **timestamped JSON versions** on the server under `data/projects/<project_id>/<YYYYMMDD_HHMMSS>.json` (keeping full version history per project). Users can also export/import a snapshot via the Plan tab's `Save` / `Load Plan` buttons.

```json
{
  "id": "project-alpha-2027",
  "name": "Project Alpha",
  "createdAt": "04-Jan-27",
  "updatedAt": "04-Jan-27",
  "capacity": [
    {
      "sprintNumber": 1,
      "sprintCode": "S-001",
      "startDate": "04-Jan-27",
      "endDate": "15-Jan-27",
      "baSp": 3,
      "devSp": 5,
      "qaSp": 3,
      "totalSp": 11,
      "extended": false
    }
  ],
  "estimates": [
    {
      "stream": "Equities",
      "featureId": "10001",
      "feature": "Buy and Sell equity products for Equities",
      "baSp": 2,
      "devSp": 3,
      "qaSp": 1,
      "totalEffortEstimate": 6
    }
  ],
  "allocations": [
    {
      "id": "alloc-uuid",
      "sprintCode": "S-001",
      "stream": "Equities",
      "featureId": "10001",
      "feature": "Buy and Sell equity products for Equities",
      "skillset": "BA",
      "task": "Analysis",
      "baSp": 2,
      "devSp": 0,
      "qaSp": 0
    }
  ]
}
```

### Key Domain Rules
- **Sprint ID format:** `S-xxx` with zero-padding (e.g., `1` → `S-001`, `26` → `S-026`).
- **Date format:** `dd-mmm-yy` everywhere in UI and serialized output (e.g., `04-Jan-27`).
- **Skillset-to-Task mapping:**
  - `BA` → `Analysis`
  - `Dev` → `Build`
  - `QA` → `Testing`
- **Remaining unallocated SP per Feature (derived):**
  - `remainingBaSp = estimate.baSp - sum(allocations for featureId where skillset == 'BA')`
  - Same for `Dev` and `QA`.
  - A Feature card appears in the **Tasks** section **only** if `remainingBaSp + remainingDevSp + remainingQaSp > 0`.
- **Sprint Summary Rows (derived per sprint):**
  - **Effort Estimate Total:** sum of allocated `BA SP`, `Dev SP`, `QA SP`, and row Total.
  - **Capacity Total:** sprint capacity `BA SP`, `Dev SP`, `QA SP`, and row Total.
  - **Surplus / Deficit:** `Capacity - Estimate` per column.
    - Deficit (`Capacity - Estimate < 0`): white text on red background.
    - Balanced (`Capacity - Estimate == 0`): neutral grey badge.
    - Surplus (`Capacity - Estimate > 0`): white text on green background.
- **Drag-and-Drop Constraints:**
  - Dragging is supported **only from Tasks → Plan** (allocated tasks cannot be dragged between sprints; click a simple `×` icon on the row to return its SP to the Tasks section).
  - Dropping a Feature into a skillset column (`BA`, `Dev`, or `QA`) where its remaining SP for that skillset is `0` is **silently blocked** (no message shown).

---

## 3. CSV Parsing & Validation Rules

### Capacity CSV (`Capacity Tab`)
- Required columns: `Sprint`, `Sprint Start Date`, `Sprint End Date`, `BA SP`, `Dev SP`, `QA SP`.
- Computes `Total SP = BA SP + Dev SP + QA SP` per sprint.
- Accepts numeric sprint identifiers (like `1`..`26` in `Capacity.csv`) and formats them as `S-001`..`S-026`.
- Validates dates and normalizes display to `dd-mmm-yy`.
- **Full-year extension:** If the uploaded file stops before the end of the year, automatically append 2-week sprints (Monday start, Friday end of the following week) carrying forward the last known sprint's `BA SP`, `Dev SP`, and `QA SP` through the last sprint of that year.
- Starts empty on fresh project creation.
- **Re-uploading:** If the project already has existing data or allocations, show a **confirmation prompt**; on confirm, **replace** the existing capacity data cleanly.

### Estimates CSV (`Estimates Tab`)
- Required columns: `Stream`, `Feature ID`, `Feature`, `BA SP`, `Dev SP`, `QA SP`, `Total Effort Estimate`.
- Extra columns are ignored.
- Header detection checks **rows 1, 2, and 3** automatically.
- Rows missing required columns/values (`Stream`, `Feature ID`, `Feature`) are ignored; blank numeric values for `BA SP`, `Dev SP`, `QA SP` default to `0`.
- Starts empty on fresh project creation.
- Uploading immediately populates both the Estimates tab and the Tasks section of the Plan tab.
- **Re-uploading:** If the project already has existing data or allocations, show a **confirmation prompt**; on confirm, **replace** the existing estimates data cleanly.

---

## 4. API Endpoints (Backend)

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/auth/login` | Validate `user` / `password`, return session token |
| `POST` | `/api/auth/logout` | Invalidate session (frontend saves all unsaved projects first) |
| `GET` | `/api/projects` | List all projects and their saved timestamped versions (metadata + last updated) |
| `POST` | `/api/projects` | Create a new empty project by name |
| `GET` | `/api/projects/{id}` | Load the latest saved version of a project |
| `GET` | `/api/projects/{id}/versions` | List all timestamped saved versions for a project |
| `GET` | `/api/projects/{id}/versions/{version}` | Load a specific timestamped version JSON |
| `PUT` | `/api/projects/{id}` | Save a new timestamped JSON snapshot under `data/projects/{id}/` |
| `POST` | `/api/projects/import` | Upload a saved `.json` file (`Load Plan`) to populate/create a project |
| `GET` | `/api/projects/{id}/export` | Download the project's `.json` snapshot |
| `POST` | `/api/projects/{id}/capacity/upload` | Parse, extend, validate, and attach Capacity CSV |
| `POST` | `/api/projects/{id}/estimates/upload` | Parse, validate, and attach Estimates CSV |

---

## 5. UI Design & Theme

### Colour Palette (`AGENTS.md`)
- **Primary Surfaces & Text:** Charcoal, Dark Grey, Slate Grey
- **Accents & Interactive Elements:** Orange, Pale Orange
- **Semantic Status Colors (`docs/PLAN.md`):**
  - Surplus (`Capacity - Estimate > 0`): Green background, white text
  - Balanced (`Capacity - Estimate == 0`): Neutral grey badge
  - Deficit (`Capacity - Estimate < 0`): Red background, white text

### Theme Modes
- **Light Mode (Default):** Clean pale-grey/off-white workspace framed with Charcoal/Slate Grey headers, Dark Grey typography, and Orange/Pale Orange active tabs, drop-zone highlights, and primary buttons.
- **Dark Mode:** Charcoal background, Dark Grey elevated cards, Slate Grey borders, light neutral text, and vibrant Orange / muted Pale Orange accents.
- Toggle accessible in the top header and persisted in `localStorage`.

### Screens & Navigation
1. **Login Page:** Clean centered card with User ID / Password form (default hint optional).
2. **Home Page:** Create New Project input + list of previously saved projects to resume, plus ability to load a `.json` plan file.
3. **Workspace Shell:**
   - Top bar: Project name, Project Switcher dropdown, Unsaved changes indicator, Light/Dark mode toggle, Logout button (saves all unsaved projects before signing out).
   - Tabs: **Plan**, **Capacity**, **Estimates**.
4. **Plan Tab:**
   - Action bar: `Save` (saves to server & optionally downloads JSON) and `Load Plan` (uploads JSON file to populate all tabs).
   - **Left/Main Scrollable Pane — Plan Section:** Vertical list of Sprint blocks (`S-001` through end of year) with columns: `Stream`, `Start`, `End`, `Feature ID`, `Feature`, `Task`, `BA SP`, `Dev SP`, `QA SP`, plus a simple `×` control per row to remove the allocation. Dedicated BA, Dev, and QA drop zones highlight during drag. Footer rows show Estimate Total, Capacity Total, and colour-coded Surplus/Deficit.
   - **Right Sticky Scrollable Pane — Tasks Section:** Draggable Feature cards showing `Stream`, `Feature ID`, `Feature`, and remaining `BA SP`, `Dev SP`, `QA SP` badges. Cards disappear automatically when all three reach `0`. Dragging near the top/bottom edge of the Plan section auto-scrolls the sprint list.
5. **Capacity Tab:** CSV upload zone (drag-and-drop or file picker) + full-year capacity table with `Total SP` column and indicator for auto-extended sprints.
6. **Estimates Tab:** CSV upload zone + parsed features table displaying all mandatory columns and count of skipped/invalid rows if any.

---

## 6. Phased Implementation Plan

### Phase 1: Project Scaffolding & Theme Setup
1. Initialize `backend/` (FastAPI, Pydantic, pytest, pytest-cov) and `frontend/` (Vite, React, TypeScript, `@dnd-kit/core`, Vitest, coverage-v8).
2. Configure `.gitignore` (include `data/projects/`, `node_modules/`, `__pycache__/`, `.venv/`).
3. Implement `scripts/start.ps1` and `scripts/stop.ps1` for starting/stopping both servers.
4. Set up Light (default) and Dark theme CSS variables using Charcoal, Slate Grey, Dark Grey, Orange & Pale Orange.

### Phase 2: Backend Core & Unit Tests
1. Implement `auth.py` (default `user` / `password` login & logout).
2. Implement `csv_parser.py` for Capacity CSV (including full-year extension & `S-xxx` / `dd-mmm-yy` normalization) and Estimates CSV (headers in row 1/2/3, blank SP = 0, ignore invalid rows & extra columns).
3. Implement `planner_service.py` (allocation, deallocation, derived remaining estimates, sprint totals, surplus/deficit).
4. Implement `storage.py` (save/load/list/import/export JSON files).
5. Build FastAPI routes in `main.py`.
6. Write pytest unit & API tests verifying all sample CSV edge cases; verify `>= 80%` coverage.

### Phase 3: Frontend Core, Auth & Navigation
1. Implement `formatters.ts` (`dd-mmm-yy`, `S-xxx`) and `calculations.ts`.
2. Build `AuthContext`, `ThemeContext`, `ProjectContext` (dirty tracking across multiple open projects + save-all-on-logout).
3. Build `LoginPage`, `HomePage`, and `Header` with project switcher.

### Phase 4: Capacity & Estimates Tabs
1. Build `CapacityTab` with CSV upload, error feedback, and full-year table.
2. Build `EstimatesTab` with CSV upload, row-1/2/3 header handling feedback, and features table.

### Phase 5: Plan Tab & Drag-and-Drop Experience
1. Build `TaskCard` and scrollable Tasks sidebar.
2. Build `SprintCard` with BA/Dev/QA drop targets, allocated task rows with a simple `×` remove icon, and Estimate / Capacity / Surplus-Deficit footer rows.
3. Integrate `@dnd-kit/core` with auto-scrolling so users can drag from Tasks to any sprint (`S-001` to end of year).
4. Wire `Save` and `Load Plan` buttons.

### Phase 6: Testing, Verification & Polish
1. Write Vitest + React Testing Library unit/component tests covering formatters, calculations, tabs, login/home, save/load, and drag/remove state transitions; verify `>= 80%` coverage.
2. End-to-end smoke test using `inputs/sample_inputs/Capacity.csv` and `inputs/sample_inputs/Feature_Estimates.csv`.
3. Verify start/stop scripts cleanly launch and terminate both Node.js and Python services.

---

## 7. Confirmed Decisions

1. **Zero-SP Drops:** Silently blocked — no message shown.
2. **Drag-and-Drop Scope:** Only allow dragging from **Tasks → Plan** (use a simple `×` icon on the row to return allocated tasks to Tasks).
3. **Zero Surplus/Deficit Styling:** When `Capacity - Estimate == 0`, render as a **neutral grey** badge.
4. **Versioned Saves:** Keep **timestamped JSON versions** per project under `data/projects/<project_id>/`.
5. **Re-uploading CSVs:** Show a **confirmation prompt** and **replace** existing data cleanly on confirm.
6. **Start/Stop Scripts:** Windows PowerShell scripts only (`scripts/start.ps1` and `scripts/stop.ps1`).
