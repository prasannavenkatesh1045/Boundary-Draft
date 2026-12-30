# Cloudflare Workers + Durable Objects Backend

This directory provides a deployable edge multiplayer backend for **Boundary Draft** using Cloudflare Workers and SQLite-backed Durable Objects (one `DraftRoom` instance per 6-character room code).

Note: The live app running inside this environment currently uses the built-in Express + `ws` server (`/server.ts`) backed by `.data/rooms.json`. Nothing is deployed to Cloudflare automatically.

## Prerequisites
- A Cloudflare account with Workers enabled
- Node.js 20+ and `wrangler` (`npm install -g wrangler` or use `npx wrangler`)

## Deploy Steps
1. Authenticate Wrangler:
   ```bash
   npx wrangler login
   ```
2. Update `cloudflare-worker/wrangler.toml`:
   - Set `ALLOWED_ORIGIN` to your hosted frontend domain.
   - Optionally set `DATASET_URL` to your hosted `players_5f649fa6.json` endpoint.
3. Deploy the worker:
   ```bash
   cd cloudflare-worker
   npx wrangler deploy
   ```
4. Wire your frontend deployment to the Worker URL (`wss://<your-worker>.workers.dev/ws/<ROOM_CODE>` and `https://<your-worker>.workers.dev/api/rooms`).

## Consistency Guarantees
- Each room maps deterministically to a single Durable Object via `idFromName(roomCode)`.
- All pick, pass, lock, and turn-order validations execute sequentially inside the room object and persist to Durable Object SQLite storage.
- Participants reconnect cleanly using their issued `participantToken`.
