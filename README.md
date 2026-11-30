# TNPSC Quest — Pilot Readiness Edition

TNPSC Quest is a bilingual web study companion for **TNPSC Group 1, Group 2/2A, Group 4 / VAO, and CTSE** preparation.

## Current Content Baseline (Pilot Release)
- **Active Question Bank:** 3,695 questions across 12 TNPSC syllabus subjects and 45 canonical topics
- **Quarantined Items Preserved Separately:** 471 flagged/defective items moved out of active circulation into `data/quarantine_lalitha_remediation.json` (total preserved inventory: 4,166)
- **Verified Official PYQs:** 8 citation-backed PYQs (`VERIFIED_PYQ`) — clearly separated from curriculum practice items
- **Editorial Review Status:** 451 items explicitly verified; 3,244 curriculum practice items tagged `NEEDS_REVIEW` (`PRACTICE (UNREVIEWED)`) until full single-question editorial sign-off completes
- **Bilingual Coverage:** Interface and explanations support English & Tamil; English-only items display an **`EN only`** badge

---

## Starting the Application (Operator Guide)

### Prerequisites
- Node.js 20+ installed

### Build & Start (Production Mode)
Run inside `E:\TNPSC\web`:

```bash
npm install
npm run build
npm run test:local
```

- **Local Access:** `http://localhost:3000`
- **LAN / Mobile Phone Testing:** `npm run test:local` binds to `0.0.0.0:3000`. Find your machine's local IP (`ipconfig` on Windows) and open `http://<YOUR-LAN-IP>:3000` on phones connected to the same Wi-Fi (allowing Windows Firewall access if prompted).
- **Standard Local-Only Start:** `npm start` also runs the production server locally (`http://localhost:3000`).
- **Note on `deploy.bat`:** `E:\TNPSC\deploy.bat` is only for committing and pushing updates to a configured Git remote/Vercel deployment — do not run it to start the local app.

> **Important Security Note:** The developer reset shortcut (`Ctrl+Shift+D`) and Dev Reset controls are disabled in production builds (`next start`) so learners cannot accidentally wipe study records.

---

## Learner Progress Backup & Restore (Browser LocalStorage)

All learner state is stored locally in the learner's browser (`localStorage`):
- Primary state key: `tnpsc_quest_global_state_v1`
- Supporting keys: `tnpsc_wizard_language_v1`, `beta_feedback_logs`, `tnpsc_wizard_pwa_dismissed`, `tnpsc_wizard_daily_oracle_v1`

**To Back Up a Learner's Progress:**
1. Open Browser DevTools (`F12`) -> **Application** (Chrome/Edge) -> **Local Storage** -> `http://localhost:3000`.
2. Copy the JSON value under `tnpsc_quest_global_state_v1` and save it as a `.json` file.

**To Restore Progress:**
1. Paste the backed-up JSON back into `tnpsc_quest_global_state_v1` in DevTools Local Storage and reload the page.

---

## Offline Behavior & Limitations
- The service worker (`web/public/sw.js`, cache `tnpsc-wizard-pilot-v1.1.0`) caches the core app shell, icons, and local JSON question banks once visited online.
- Browsing previously cached pages and practicing from the loaded bank works offline.
- Text-to-Speech narration (`Web Speech API`) depends on the user's browser/OS voice support and may require online connectivity on some devices.

---

## Troubleshooting
- **Blank screen or stale UI after an update:** Unregister the Service Worker in DevTools (`Application -> Service Workers -> Unregister`) and hard-reload (`Ctrl+Shift+R`).
- **Port 3000 already in use:** Stop existing `node` server processes or launch with `npx next start -p 3001`.
- **Progress appears reset:** Confirm the browser is opening the exact same origin (`localhost` vs `127.0.0.1` vs LAN IP), as `localStorage` is isolated per origin.
