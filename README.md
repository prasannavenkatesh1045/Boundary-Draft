# Boundary Draft — International Cricket Squad Draft

A real-time multiplayer all-time international cricket squad drafting game built around the audited 300-player dataset (`public/assets/aistudio/players_5f649fa6.json`), `AUDIT_REPORT_836694db.md`, and `DATA_SOURCES_191ae56c.md`.

## Key Features
- **Real-time WebSocket multiplayer**: Server-authoritative rooms over Express + `ws` (`/ws`) with persistent local JSON storage (`.data/rooms.json`) so refreshes, disconnects, and server restarts preserve drafts.
- **Strict draft rules**: 2–8 managers, 2 or 3 passes each, Test/ODI/T20I format selection, random first picker with fixed repeating turn order (no snake draft, no turn timer), 20 permanent squad slots, no auto-assignment, no duplicate players, passed players permanently removed, confirmation modals before every pick and pass.
- **Data honesty & audit compliance**: Exact 300 supplied player records kept separate from app logic. No invented stats or photos. Draft screen hides points, ratings, and stat rankings. Post-draft comparison displays `"Data unavailable"` / `"–"` for missing values and flags `computed_unverified`, `known_short_of_reference`, `provisional`, `disputed`, and `unsupported` slots (including Vice-Captain with 0 eligible players).
- **Deterministic comparison engine**: Slot-by-slot evaluation across identical positions using selected-format data only (`/src/shared/scoring.ts`).
- **Server-side AI squad explanation**: Uses the `@google/genai` Interactions API (`gemini-helium`) strictly to explain the deterministic scoring outputs — never fabricating stats or overriding winners.
- **Deployable Cloudflare Workers reference**: See `/cloudflare-worker/` for a ready-to-deploy Workers + SQLite-backed Durable Objects backend.

## Local Development
```bash
npm install
npm run dev
```
The server runs on port `3000` (HTTP + WebSocket at `/ws`).

## Environment Variables
Define these in `.env` (or AI Studio Secrets):
- `GEMINI_API_KEY`: Required server-side for the post-draft AI Squad Analysis endpoint (`POST /api/rooms/:code/analysis`).
- `APP_URL`: Optional hosted base URL for share links.

## Updating the Dataset
Replace `/public/assets/aistudio/players_5f649fa6.json` while keeping the 300-record schema defined in `/src/shared/types.ts`. The server loads this file at boot (`server/roomStore.ts`) without duplicating data into application logic.

## Attribution & Data Scope
- Ball-by-ball source: Cricsheet (ODC-BY 1.0)
- Player IDs / metadata register: ESPNcricinfo-derived register / `cricketdata`
- Coverage cutoffs: Test `2026-06-25`, ODI `2026-06-16`, T20I `2026-06-28`
- Compiled & audited: `2026-12-30`
