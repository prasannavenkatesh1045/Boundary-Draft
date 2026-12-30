import dotenv from 'dotenv';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { WebSocket, WebSocketServer } from 'ws';
import {
  CRICKET_FORMATS,
  type ClientWSMessage,
  type CricketFormat,
  type ServerWSMessage,
} from './src/shared/types.ts';
import { DatasetRegistry, RoomStore } from './server/roomStore.ts';
import { generateSquadAIAnalysis } from './server/aiAnalysis.ts';

dotenv.config();

interface SocketClient {
  ws: WebSocket;
  roomCode: string | null;
  participantId: string | null;
}

const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const dataset = new DatasetRegistry();
  const roomStore = new RoomStore(dataset);

  const app = express();
  app.use(express.json({ limit: '256kb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  const roomSockets = new Map<string, Set<SocketClient>>();

  function sendJson(ws: WebSocket, payload: ServerWSMessage) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcastRoom(roomCode: string) {
    const room = roomStore.getRoom(roomCode);
    if (!room) return;
    const clients = roomSockets.get(room.code);
    if (!clients || clients.size === 0) return;
    const message: ServerWSMessage = {
      type: 'room_state',
      room: roomStore.toPublicState(room),
    };
    const serialized = JSON.stringify(message);
    for (const client of clients) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(serialized);
      }
    }
  }

  function registerClient(client: SocketClient, roomCode: string, participantId: string) {
    if (client.roomCode && client.roomCode !== roomCode) {
      unregisterClient(client);
    }
    client.roomCode = roomCode;
    client.participantId = participantId;
    let set = roomSockets.get(roomCode);
    if (!set) {
      set = new Set();
      roomSockets.set(roomCode, set);
    }
    set.add(client);
    roomStore.setParticipantConnected(roomCode, participantId, true);
  }

  function unregisterClient(client: SocketClient) {
    if (!client.roomCode) return;
    const code = client.roomCode;
    const pid = client.participantId;
    const set = roomSockets.get(code);
    if (set) {
      set.delete(client);
      if (set.size === 0) roomSockets.delete(code);
    }
    if (pid) {
      const stillConnected = set ? Array.from(set).some((c) => c.participantId === pid) : false;
      roomStore.setParticipantConnected(code, pid, stillConnected);
    }
    client.roomCode = null;
    client.participantId = null;
    broadcastRoom(code);
  }

  wss.on('connection', (ws) => {
    const client: SocketClient = { ws, roomCode: null, participantId: null };

    ws.on('message', (raw) => {
      let msg: ClientWSMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientWSMessage;
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid WebSocket message format.' });
        return;
      }

      try {
        switch (msg.type) {
          case 'ping': {
            sendJson(ws, { type: 'pong' });
            break;
          }
          case 'join_room': {
            const { room, participant } = roomStore.joinOrReconnect({
              roomCode: msg.roomCode,
              displayName: msg.displayName,
              participantToken: msg.participantToken,
              hostToken: msg.hostToken,
            });
            registerClient(client, room.code, participant.id);
            sendJson(ws, {
              type: 'session',
              participantId: participant.id,
              participantToken: participant.token,
              isHost: participant.isHost,
              roomCode: room.code,
            });
            broadcastRoom(room.code);
            break;
          }
          case 'start_draft': {
            if (!client.roomCode || !client.participantId) {
              throw new Error('Join a room first.');
            }
            const room = roomStore.startDraft(client.roomCode, client.participantId);
            broadcastRoom(room.code);
            break;
          }
          case 'pause_draft': {
            if (!client.roomCode || !client.participantId) {
              throw new Error('Join a room first.');
            }
            const room = roomStore.pauseDraft(client.roomCode, client.participantId);
            broadcastRoom(room.code);
            break;
          }
          case 'resume_draft': {
            if (!client.roomCode || !client.participantId) {
              throw new Error('Join a room first.');
            }
            const room = roomStore.resumeDraft(client.roomCode, client.participantId);
            broadcastRoom(room.code);
            break;
          }
          case 'end_draft': {
            if (!client.roomCode || !client.participantId) {
              throw new Error('Join a room first.');
            }
            const room = roomStore.endDraft(client.roomCode, client.participantId);
            broadcastRoom(room.code);
            break;
          }
          case 'pick_player': {
            if (!client.roomCode || !client.participantId) {
              throw new Error('Join a room first.');
            }
            const room = roomStore.pickPlayer(
              client.roomCode,
              client.participantId,
              msg.slot,
              msg.playerId
            );
            broadcastRoom(room.code);
            break;
          }
          case 'pass_player': {
            if (!client.roomCode || !client.participantId) {
              throw new Error('Join a room first.');
            }
            const room = roomStore.passPlayer(
              client.roomCode,
              client.participantId,
              msg.playerId
            );
            broadcastRoom(room.code);
            break;
          }
          default:
            sendJson(ws, { type: 'error', message: 'Unsupported action.' });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Action failed.';
        sendJson(ws, { type: 'error', message });
      }
    });

    ws.on('close', () => {
      unregisterClient(client);
    });

    ws.on('error', () => {
      unregisterClient(client);
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      datasetCount: dataset.allIds.length,
      aiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
    });
  });

  app.get('/api/dataset/meta', (_req, res) => {
    res.json(dataset.getMetaSummary());
  });

  app.post('/api/rooms', (req, res) => {
    try {
      const body = req.body as {
        hostName?: string;
        maxParticipants?: number;
        passesPerParticipant?: number;
        format?: string;
      };
      const format = CRICKET_FORMATS.includes(body.format as CricketFormat)
        ? (body.format as CricketFormat)
        : 'odi';
      const passes: 2 | 3 = Number(body.passesPerParticipant) === 3 ? 3 : 2;
      const maxParticipants = Number(body.maxParticipants ?? 4);

      const created = roomStore.createRoom({
        hostName: String(body.hostName ?? ''),
        maxParticipants: Number.isFinite(maxParticipants) ? maxParticipants : 4,
        passesPerParticipant: passes,
        format,
      });

      res.status(201).json({
        roomCode: created.room.code,
        hostToken: created.hostToken,
        participantId: created.hostParticipantId,
        participantToken: created.hostParticipantToken,
        room: roomStore.toPublicState(created.room),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to create room.',
      });
    }
  });

  app.get('/api/rooms/:code', (req, res) => {
    const room = roomStore.getRoom(req.params.code);
    if (!room) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    res.json({
      code: room.code,
      status: room.status,
      format: room.format,
      maxParticipants: room.maxParticipants,
      participantCount: room.participants.length,
      passesPerParticipant: room.passesPerParticipant,
    });
  });

  app.post('/api/rooms/:code/analysis', async (req, res) => {
    try {
      const room = roomStore.getRoom(req.params.code);
      if (!room) {
        res.status(404).json({ error: 'Room not found.' });
        return;
      }
      if (room.status !== 'completed' || !room.scoring) {
        res.status(400).json({ error: 'AI squad analysis is available only after the draft finishes.' });
        return;
      }
      const force = Boolean((req.body as { force?: boolean } | undefined)?.force);
      if (room.aiAnalysis && !force) {
        res.json({ analysis: room.aiAnalysis });
        return;
      }
      const analysis = await generateSquadAIAnalysis(room.scoring);
      roomStore.saveAIAnalysis(room.code, analysis);
      broadcastRoom(room.code);
      res.json({ analysis });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate AI analysis.';
      res.status(500).json({ error: message });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/') || req.path.startsWith('/ws')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Boundary Draft server running on http://0.0.0.0:${PORT} (ws path: /ws)`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
