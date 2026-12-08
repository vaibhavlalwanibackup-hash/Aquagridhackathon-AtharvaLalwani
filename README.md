# AquaGrid – Smart Water Management System

**Tagline:** *Every Drop Connected. Every Ward Protected.*

AquaGrid is a full-stack smart-city water management platform connecting **Citizens** and **Municipal Water Administration** to monitor ward-level water availability, coordinate emergency water tanker dispatches, report & resolve pipeline leakages with photo evidence, calculate household consumption, and broadcast shortage advisories.

> **Note on Data:** All ward telemetry, reservoir metrics, tanker fleet records, and initial alerts use clearly labeled **simulated municipal data** across 10 wards (`W-01` through `W-10`), persisted locally in `server/data/db.json` (a lightweight zero-setup alternative to MongoDB).

## Tech Stack
- **Frontend:** React 18 (Vite), Tailwind CSS, Lucide Icons, Recharts
- **Backend:** Node.js, Express, Multer (image upload handling), persistent JSON datastore (`server/store.js`)

## Key Features
### Citizen Portal
1. **Ward-wise Water Dashboard:** Live status (`Normal`, `Limited`, `Shortage`), reservoir tank %, line pressure (PSI), supply vs. demand chart, and morning/evening supply timings for 10 wards.
2. **Water Tanker Allocation:** Request emergency tankers (`5,000L` / `10,000L` / `20,000L`) and track real-time approval, tanker assignment, driver, and ETA.
3. **Pipeline Leakage Reporting:** Submit leakage reports with ward, location, severity, description, and uploaded photo evidence (`multipart/form-data`), and track repair progress.
4. **Household Water Calculator:** Interactive daily & monthly consumption estimator with per-capita LPCD benchmarking, breakdown charts, and dynamic water-saving tips.
5. **Shortage Notifications:** Real-time municipal shortage alert banner, notification bell, and filterable alerts center.

### Municipal Admin Panel
1. **Command Overview:** Live queues for pending tankers, open leakage reports, disrupted wards, and water saved.
2. **Ward & Schedule Control:** Update ward status, reservoir/pressure metrics, and supply timings in real time.
3. **Tanker Dispatch Desk:** Approve/reject requests, assign fleet tankers (`TNK-101`–`TNK-106`), set ETAs, and mark deliveries complete.
4. **Leakage Complaint Queue:** Inspect citizen-uploaded photos, dispatch repair squads, and mark leaks resolved (automatically calculating prevented water loss).
5. **Alert Publisher:** Broadcast new shortage notifications or resolve active alerts.
6. **Analytics & Reports:** Interactive 7-day trends, ward status breakdown, and 1-click CSV report export.

## Running Locally
```bash
# 1. Install dependencies (if not already installed)
npm run install:all

# 2. Build frontend & start Express server (serves both API + built UI on port 5000)
npm run build
npm start
```
Or run in development mode (API on `:5000`, Vite dev server on `:5173` with `/api` proxy):
```bash
# Terminal 1
npm run dev:server

# Terminal 2
npm run dev:client
```
