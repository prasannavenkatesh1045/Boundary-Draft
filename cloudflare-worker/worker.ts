/**
 * Deployable Cloudflare Workers + Durable Objects backend for Boundary Draft.
 * Uses SQLite-backed Durable Object storage per room code for strong consistency
 * and WebSocket hibernation across multiplayer participants.
 *
 * NOTE: This reference worker implements the exact same room/draft protocol
 * as the Express + ws server in /server.ts. Deploy it with `npx wrangler deploy`
 * and point your frontend's WS URL to this worker if you want global edge scaling.
 */

export interface Env {
  DRAFT_ROOM: DurableObjectNamespace;
  ALLOWED_ORIGIN: string;
  DATASET_URL?: string;
}

const SQUAD_SLOTS = [
  'Opening Batter 1',
  'Opening Batter 2',
  'Top-Order Batter',
  'Middle-Order Batter',
  'Wicketkeeper',
  'Finisher',
  'All-Rounder 1',
  'All-Rounder 2',
  'Spinner',
  'Fast Bowler 1',
  'Fast Bowler 2',
  'Death-Over Specialist',
  'Swing / New-Ball Specialist',
  'Specialist Fielder',
  'Reflexes Specialist',
  'Captain',
  'Vice-Captain',
  'Anchor Batter',
  'Timing Specialist',
  'Explosiveness Specialist',
] as const;

type SquadSlot = (typeof SQUAD_SLOTS)[number];
type CricketFormat = 'test' | 'odi' | 't20i';

interface RoomParticipant {
  id: string;
  token: string;
  name: string;
  isHost: boolean;
  joinedAt: string;
  passesRemaining: number;
  squad: Record<SquadSlot, string | null>;
}

interface RoomSnapshot {
  code: string;
  hostToken: string;
  status: 'lobby' | 'active' | 'paused' | 'completed';
  format: CricketFormat;
  maxParticipants: number;
  passesPerParticipant: 2 | 3;
  createdAt: string;
  turnOrder: string[];
  currentTurnIndex: number;
  currentPlayerId: string | null;
  availablePoolIds: string[];
  passedPlayerIds: string[];
  pickedPlayerIds: string[];
  participants: RoomParticipant[];
  activity: Array<{ id: string; type: string; message: string; timestamp: string }>;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ROOM_ALPHABET[b % ROOM_ALPHABET.length]).join('');
}

function randomToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomInt(max: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

function emptySquad(): Record<SquadSlot, string | null> {
  const out = {} as Record<SquadSlot, string | null>;
  for (const s of SQUAD_SLOTS) out[s] = null;
  return out;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, runtime: 'cloudflare-workers-durable-objects' }, { headers: cors });
    }

    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      const code = randomCode();
      const id = env.DRAFT_ROOM.idFromName(code);
      const stub = env.DRAFT_ROOM.get(id);
      const body = await request.text();
      const resp = await stub.fetch(`https://do.internal/init?code=${code}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      const data = await resp.text();
      return new Response(data, {
        status: resp.status,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const wsMatch = url.pathname.match(/^\/ws\/([A-Z0-9]{6})$/i);
    if (wsMatch) {
      const code = wsMatch[1].toUpperCase();
      const stub = env.DRAFT_ROOM.get(env.DRAFT_ROOM.idFromName(code));
      return stub.fetch(request);
    }

    const roomMatch = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]{6})$/i);
    if (roomMatch && request.method === 'GET') {
      const code = roomMatch[1].toUpperCase();
      const stub = env.DRAFT_ROOM.get(env.DRAFT_ROOM.idFromName(code));
      const resp = await stub.fetch('https://do.internal/summary');
      const data = await resp.text();
      return new Response(data, {
        status: resp.status,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    return Response.json({ error: 'Not found' }, { status: 404, headers: cors });
  },
};

export class DraftRoom implements DurableObject {
  private readonly state: DurableObjectState;
  private readonly env: Env;
  private room: RoomSnapshot | null = null;
  private readonly sessions = new Map<WebSocket, { participantId: string | null }>();

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.env = env;
    this.state.blockConcurrencyWhile(async () => {
      const saved = await this.state.storage.get<RoomSnapshot>('room');
      if (saved) this.room = saved;
    });
  }

  private async persist() {
    if (this.room) {
      await this.state.storage.put('room', this.room);
    }
  }

  private async loadDatasetIds(): Promise<string[]> {
    if (this.env.DATASET_URL) {
      const resp = await fetch(this.env.DATASET_URL);
      if (resp.ok) {
        const parsed = (await resp.json()) as { players: Array<{ player_id: string }> };
        if (Array.isArray(parsed.players) && parsed.players.length === 300) {
          return parsed.players.map((p) => p.player_id);
        }
      }
    }
    return Array.from({ length: 300 }, (_, i) => `P${String(i + 1).padStart(3, '0')}`);
  }

  private drawNextPlayer(): string | null {
    if (!this.room || this.room.availablePoolIds.length === 0) return null;
    const idx = randomInt(this.room.availablePoolIds.length);
    const [picked] = this.room.availablePoolIds.splice(idx, 1);
    return picked ?? null;
  }

  private countPicks(p: RoomParticipant): number {
    return SQUAD_SLOTS.reduce((acc, s) => acc + (p.squad[s] ? 1 : 0), 0);
  }

  private advanceTurn() {
    if (!this.room) return;
    const len = this.room.turnOrder.length;
    for (let step = 1; step <= len; step += 1) {
      const nextIdx = (this.room.currentTurnIndex + step) % len;
      const p = this.room.participants.find((m) => m.id === this.room!.turnOrder[nextIdx]);
      if (p && this.countPicks(p) < SQUAD_SLOTS.length) {
        this.room.currentTurnIndex = nextIdx;
        return;
      }
    }
  }

  private broadcastState() {
    if (!this.room) return;
    const payload = JSON.stringify({ type: 'room_state', room: this.room });
    for (const ws of this.sessions.keys()) {
      try {
        ws.send(payload);
      } catch {
        this.sessions.delete(ws);
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/init' && request.method === 'POST') {
      const code = url.searchParams.get('code') || randomCode();
      const body = (await request.json()) as {
        hostName: string;
        maxParticipants?: number;
        passesPerParticipant?: 2 | 3;
        format?: CricketFormat;
      };
      const hostName = String(body.hostName || '').trim().slice(0, 28);
      if (!hostName) return Response.json({ error: 'Display name required' }, { status: 400 });

      const passes: 2 | 3 = body.passesPerParticipant === 3 ? 3 : 2;
      const maxParticipants = Math.min(8, Math.max(2, Number(body.maxParticipants || 4)));
      const format: CricketFormat =
        body.format === 'test' || body.format === 't20i' ? body.format : 'odi';
      const hostToken = randomToken();
      const participantId = `p_${randomToken().slice(0, 16)}`;
      const participantToken = randomToken();
      const now = new Date().toISOString();

      this.room = {
        code,
        hostToken,
        status: 'lobby',
        format,
        maxParticipants,
        passesPerParticipant: passes,
        createdAt: now,
        turnOrder: [],
        currentTurnIndex: 0,
        currentPlayerId: null,
        availablePoolIds: await this.loadDatasetIds(),
        passedPlayerIds: [],
        pickedPlayerIds: [],
        participants: [
          {
            id: participantId,
            token: participantToken,
            name: hostName,
            isHost: true,
            joinedAt: now,
            passesRemaining: passes,
            squad: emptySquad(),
          },
        ],
        activity: [
          {
            id: `ev_${randomToken().slice(0, 8)}`,
            type: 'room_created',
            message: `${hostName} created room ${code}.`,
            timestamp: now,
          },
        ],
      };

      await this.persist();
      return Response.json(
        { roomCode: code, hostToken, participantId, participantToken },
        { status: 201 }
      );
    }

    if (url.pathname === '/summary') {
      if (!this.room) return Response.json({ error: 'Room not found' }, { status: 404 });
      return Response.json({
        code: this.room.code,
        status: this.room.status,
        format: this.room.format,
        participantCount: this.room.participants.length,
        maxParticipants: this.room.maxParticipants,
      });
    }

    if (request.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.accept();
      this.sessions.set(server, { participantId: null });

      server.addEventListener('message', async (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
          if (!this.room) throw new Error('Room not initialized');
          const session = this.sessions.get(server);

          if (msg.type === 'join_room') {
            const token = typeof msg.participantToken === 'string' ? msg.participantToken : '';
            let p = this.room.participants.find((m) => m.token === token);
            if (!p) {
              if (this.room.status !== 'lobby') throw new Error('Draft already started');
              if (this.room.participants.length >= this.room.maxParticipants) {
                throw new Error('Room is full');
              }
              const name = String(msg.displayName || '').trim().slice(0, 28);
              if (!name) throw new Error('Display name required');
              p = {
                id: `p_${randomToken().slice(0, 16)}`,
                token: randomToken(),
                name,
                isHost: msg.hostToken === this.room.hostToken,
                joinedAt: new Date().toISOString(),
                passesRemaining: this.room.passesPerParticipant,
                squad: emptySquad(),
              };
              this.room.participants.push(p);
            }
            if (session) session.participantId = p.id;
            server.send(
              JSON.stringify({
                type: 'session',
                participantId: p.id,
                participantToken: p.token,
                isHost: p.isHost,
                roomCode: this.room.code,
              })
            );
            await this.persist();
            this.broadcastState();
            return;
          }

          if (!session?.participantId) throw new Error('Join the room first');
          const actor = this.room.participants.find((m) => m.id === session.participantId);
          if (!actor) throw new Error('Participant not found');

          if (msg.type === 'start_draft') {
            if (!actor.isHost) throw new Error('Host only');
            if (this.room.participants.length < 2) throw new Error('Need at least 2 participants');
            const offset = randomInt(this.room.participants.length);
            this.room.turnOrder = this.room.participants.map(
              (_, i) => this.room!.participants[(offset + i) % this.room!.participants.length].id
            );
            this.room.currentTurnIndex = 0;
            this.room.status = 'active';
            this.room.currentPlayerId = this.drawNextPlayer();
          } else if (msg.type === 'pause_draft') {
            if (!actor.isHost) throw new Error('Host only');
            this.room.status = 'paused';
          } else if (msg.type === 'resume_draft') {
            if (!actor.isHost) throw new Error('Host only');
            this.room.status = 'active';
          } else if (msg.type === 'end_draft') {
            if (!actor.isHost) throw new Error('Host only');
            this.room.status = 'completed';
            this.room.currentPlayerId = null;
          } else if (msg.type === 'pick_player') {
            if (this.room.status !== 'active') throw new Error('Draft not active');
            if (this.room.turnOrder[this.room.currentTurnIndex] !== actor.id) {
              throw new Error('Not your turn');
            }
            const slot = msg.slot as SquadSlot;
            const playerId = String(msg.playerId || '');
            if (!SQUAD_SLOTS.includes(slot) || actor.squad[slot] !== null) {
              throw new Error('Invalid or locked slot');
            }
            if (playerId !== this.room.currentPlayerId) throw new Error('Stale player card');
            actor.squad[slot] = playerId;
            this.room.pickedPlayerIds.push(playerId);
            const allDone = this.room.participants.every((m) => this.countPicks(m) >= SQUAD_SLOTS.length);
            if (allDone) {
              this.room.status = 'completed';
              this.room.currentPlayerId = null;
            } else {
              this.advanceTurn();
              this.room.currentPlayerId = this.drawNextPlayer();
            }
          } else if (msg.type === 'pass_player') {
            if (this.room.status !== 'active') throw new Error('Draft not active');
            if (this.room.turnOrder[this.room.currentTurnIndex] !== actor.id) {
              throw new Error('Not your turn');
            }
            if (actor.passesRemaining <= 0) throw new Error('No passes remaining');
            const playerId = String(msg.playerId || '');
            if (playerId !== this.room.currentPlayerId) throw new Error('Stale player card');
            actor.passesRemaining -= 1;
            this.room.passedPlayerIds.push(playerId);
            this.advanceTurn();
            this.room.currentPlayerId = this.drawNextPlayer();
          }

          await this.persist();
          this.broadcastState();
        } catch (err) {
          server.send(
            JSON.stringify({
              type: 'error',
              message: err instanceof Error ? err.message : 'Action error',
            })
          );
        }
      });

      server.addEventListener('close', () => {
        this.sessions.delete(server);
      });

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not found', { status: 404 });
  }
}
