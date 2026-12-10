# TrackSense – Sonpur Division (East Central Railway)

An advisory AI decision-support prototype for Station Masters and Section Controllers in Indian Railways' Sonpur Division (`SEE`, `HJP`, `CPR`, `SV`, `MFP`).

> **Safety Notice:** TrackSense is **advisory only**. It never controls signals, points, or interlocking. Final authority always rests with the Station Master / Section Controller.

## Architecture Summary

1. **Frontend (`src/`)**: React 19 + TypeScript + Vite + Tailwind CSS + Recharts + custom interactive SVG Time-Space Diagram & Yard Schematic.
2. **Constraint & Optimization Engine (`src/engine/`)**:
   - `constraints.ts`: Deterministic 8-point hard railway safety verification (one train per platform/line, block headway & single-line exclusion, platform length vs rake length, minimum dwell, point/throat route conflicts, engineering/traffic blocks, TSR caps, max section speed).
   - `optimizer.ts`: Discrete constraint-programming solver (CP-SAT equivalent in TypeScript, plus OR-Tools CP-SAT formulation in `backend_py/optimizer.py`), Vacant Slot Finder, and What-If Simulator.
   - `delayModel.ts`: Gated Temporal Neural Net (`GRU-TS`) vs LightGBM-style baseline trained on 6 months (2,880 records) of synthetic Bihar winter-fog, rake-link, and freight variance data.
3. **Backend & Real-Time Layer (`server.ts`, `src/db/database.ts`)**: Express + WebSockets (`ws`) + SQLite (`node:sqlite` with `RailwayDataAdapter` interface) + Role-Based Access Control (`Station Master`, `Section Controller`, `Admin/Viewer`) and immutable audit logging.
4. **Python FastAPI / PyTorch / OR-Tools Companion (`backend_py/`)**: Ready-to-run SQLAlchemy, PyTorch `GRU`, `lightgbm`, and Google `ortools` CP-SAT implementation for local Python deployments.

## Assumptions

- Station layouts, platform lengths, and block distances (`SEE`, `HJP`, `CPR`, `SV`, `MFP`) are representative demo values flagged *"Verify against current division list"* and are editable in **Data & Config**.
- Delay predictions use a 6-month synthetic Bihar winter-fog dataset rather than live CRIS/NTES feeds.
- The live web runtime executes in a single Node/Express + WebSocket process on port `3000` (with `backend_py/` provided for local `uvicorn` / `docker compose up` Python ML workflows).

## Running Locally

### Option 1: Single Command (Full-Stack Node + Vite + WebSockets on Port 3000)
```bash
npm install
npm run dev
```
Open `http://localhost:3000` (or `http://localhost:3000/?autostart=1` to jump straight into Hajipur Jn as Station Master).

### Option 2: Docker Compose (Web + Python FastAPI/PyTorch/OR-Tools)
```bash
docker compose up
```

### Option 3: Python Backend Separately
```bash
pip install -r backend_py/requirements-ml.txt
uvicorn backend_py.main:app --reload --port 8000
```

### Option 4: Vercel Multi-Service Local Dev & Deployment
`vercel.json` configures two services in a single Vercel project: `app` (Vite SPA + `/api/*` serverless Express handler) and internal `backend_py` (FastAPI), connected via the `BACKEND_PY_URL` service binding. (`backend_py/requirements.txt` uses a slim NumPy runtime to stay well below Vercel's 500 MB function limit, while `requirements-ml.txt` includes full PyTorch/LightGBM/OR-Tools for Docker/local setups.)
```bash
vercel dev
```

## Running Automated Tests
```bash
npx --yes tsx --test src/engine/railway.test.ts src/engine/api.test.ts
```

## Core Screens Included
- **Login & Role-Based Access**: Station Master, Section Controller, Admin/Viewer.
- **Station Dashboard**: Trains table, 6-hour Time-Space Gantt (with drag-to-preview what-if), Yard Schematic SVG, and AI Recommendations with 8-point Safety Checks & Accept/Reject/Modify.
- **Division Overview**: Schematic map of Sonpur Division stations and block congestion + division KPIs.
- **Vacant Slot Finder**: Ranked conflict-free insertion windows with safety margins.
- **What-If Simulator**: Delay/block/fog TSR injection with Baseline vs AI comparison.
- **Alerts**: Conflict radar, rake-link risks, platform shortages, and TSR impacts.
- **Reports & Audit Log**: Immutable operator audit trail with CSV export and print/PDF support.
- **Model Performance**: GRU-TS vs LightGBM MAE/RMSE comparison, predicted vs actual chart, and feature importance.
- **Data & Config**: CSV adapter import and editable station infrastructure.

## Future Work
- **Connect real CRIS / COA / NTES data via official channels**: Replace `SqliteRailwayStore` behind `RailwayDataAdapter` with authenticated Control Office Application (COA), National Train Enquiry System (NTES), and FOIS feeds.
- **Integrate with interlocking status feeds**: Read read-only Electronic Interlocking (EI) / Data Logger point, track-circuit, and signal aspect telemetry for real-time yard occupancy.
- **Safety certification path**: Undergo RDSO / CENELEC EN 50128 & EN 50129 SIL-2 advisory validation, formal fault-tree analysis, and shadow-mode field trials on Sonpur Division prior to operational rollout.
