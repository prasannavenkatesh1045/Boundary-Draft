import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  CRICKET_FORMATS,
  FORMAT_LABELS,
  SQUAD_SLOTS,
  type ActivityEvent,
  type ActivityType,
  type CricketFormat,
  type DatasetFile,
  type DraftAIAnalysis,
  type DraftPlayerCard,
  type ParticipantPublic,
  type PlayerRecord,
  type RoomPublicState,
  type RoomStatus,
  type ScoringResult,
  type SquadSlot,
} from '../src/shared/types.ts';
import { toDraftPlayerCard } from '../src/shared/players.ts';
import { computeDraftScoring } from '../src/shared/scoring.ts';

interface StoredParticipant {
  id: string;
  token: string;
  name: string;
  isHost: boolean;
  joinedAt: string;
  passesRemaining: number;
  squad: Record<SquadSlot, string | null>;
}

export interface StoredRoom {
  code: string;
  hostToken: string;
  status: RoomStatus;
  format: CricketFormat;
  maxParticipants: number;
  passesPerParticipant: 2 | 3;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  completedNaturally: boolean;
  turnOrder: string[];
  currentTurnIndex: number;
  currentPlayerId: string | null;
  availablePoolIds: string[];
  passedPlayerIds: string[];
  pickedPlayerIds: string[];
  participants: StoredParticipant[];
  activity: ActivityEvent[];
  scoring: ScoringResult | null;
  aiAnalysis: DraftAIAnalysis | null;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const DATASET_PATH = path.resolve(process.cwd(), 'public/assets/aistudio/players_5f649fa6.json');
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function createEmptySquad(): Record<SquadSlot, string | null> {
  const squad = {} as Record<SquadSlot, string | null>;
  for (const slot of SQUAD_SLOTS) {
    squad[slot] = null;
  }
  return squad;
}

function secureRandomInt(max: number): number {
  return crypto.randomInt(0, max);
}

function makeRoomCode(existing: Map<string, StoredRoom>): string {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += ROOM_ALPHABET[secureRandomInt(ROOM_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function makeToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

export function sanitizeDisplayName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 28);
}

export class DatasetRegistry {
  public readonly metadata: DatasetFile['metadata'];
  public readonly players: PlayerRecord[];
  public readonly byId: Map<string, PlayerRecord>;
  public readonly allIds: string[];

  constructor() {
    const raw = fs.readFileSync(DATASET_PATH, 'utf8');
    const parsed = JSON.parse(raw) as DatasetFile;
    if (!Array.isArray(parsed.players) || parsed.players.length !== 300) {
      throw new Error(`Expected exactly 300 players in dataset, found ${parsed.players?.length ?? 0}`);
    }
    this.metadata = parsed.metadata;
    this.players = parsed.players;
    this.byId = new Map(parsed.players.map((p) => [p.player_id, p]));
    this.allIds = parsed.players.map((p) => p.player_id);
  }

  public getMetaSummary() {
    const counts = {
      test: { usable: 0, verified: 0, unverified: 0, knownShort: 0, withheldOrNoData: 0 },
      odi: { usable: 0, verified: 0, unverified: 0, knownShort: 0, withheldOrNoData: 0 },
      t20i: { usable: 0, verified: 0, unverified: 0, knownShort: 0, withheldOrNoData: 0 },
    };
    let noStatsAtAll = 0;
    let photoAvailable = 0;
    let viceCaptainEligible = 0;

    for (const p of this.players) {
      if (!p.stats.test && !p.stats.odi && !p.stats.t20i) noStatsAtAll += 1;
      if (p.player_image_url) photoAvailable += 1;
      if (p.eligible_slots.includes('Vice-Captain')) viceCaptainEligible += 1;
      for (const f of CRICKET_FORMATS) {
        const s = p.stats_verification[f]?.status ?? 'no_data';
        if (s === 'replaced_with_reference' || s === 'core_totals_match_reference') {
          counts[f].verified += 1;
          if (p.stats[f]) counts[f].usable += 1;
        } else if (s === 'computed_unverified') {
          counts[f].unverified += 1;
          if (p.stats[f]) counts[f].usable += 1;
        } else if (s === 'known_short_of_reference') {
          counts[f].knownShort += 1;
          if (p.stats[f]) counts[f].usable += 1;
        } else {
          counts[f].withheldOrNoData += 1;
        }
      }
    }

    return {
      recordCount: this.metadata.record_count,
      compiled: this.metadata.compiled,
      audited: this.metadata.audited,
      note: this.metadata.note,
      statsCoverage: this.metadata.stats_coverage,
      formatCounts: counts,
      noStatsAtAll,
      photoAvailable,
      viceCaptainEligible,
    };
  }
}

export class RoomStore {
  private readonly dataset: DatasetRegistry;
  private readonly rooms = new Map<string, StoredRoom>();
  private readonly presence = new Map<string, Set<string>>();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(dataset: DatasetRegistry) {
    this.dataset = dataset;
    this.loadFromDisk();
  }

  private loadFromDisk() {
    try {
      if (!fs.existsSync(ROOMS_FILE)) return;
      const raw = fs.readFileSync(ROOMS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as StoredRoom[];
      if (Array.isArray(parsed)) {
        for (const room of parsed) {
          if (room && typeof room.code === 'string') {
            this.rooms.set(room.code.toUpperCase(), room);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load persisted rooms:', err);
    }
  }

  private schedulePersist() {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        const tmpFile = `${ROOMS_FILE}.tmp`;
        const payload = JSON.stringify(Array.from(this.rooms.values()));
        fs.writeFileSync(tmpFile, payload, 'utf8');
        fs.renameSync(tmpFile, ROOMS_FILE);
      } catch (err) {
        console.error('Failed to persist rooms:', err);
      }
    }, 80);
  }

  private pushActivity(
    room: StoredRoom,
    type: ActivityType,
    message: string,
    extra?: Partial<Pick<ActivityEvent, 'participantName' | 'playerName' | 'slot'>>
  ) {
    room.activity.unshift({
      id: makeId('ev'),
      type,
      message,
      timestamp: new Date().toISOString(),
      ...extra,
    });
    if (room.activity.length > 100) {
      room.activity.length = 100;
    }
  }

  private drawNextPlayerId(room: StoredRoom): string | null {
    if (room.availablePoolIds.length === 0) return null;
    const idx = secureRandomInt(room.availablePoolIds.length);
    const [picked] = room.availablePoolIds.splice(idx, 1);
    return picked ?? null;
  }

  private countPicks(p: StoredParticipant): number {
    let count = 0;
    for (const slot of SQUAD_SLOTS) {
      if (p.squad[slot] !== null) count += 1;
    }
    return count;
  }

  private allSquadsFull(room: StoredRoom): boolean {
    return room.participants.every((p) => this.countPicks(p) >= SQUAD_SLOTS.length);
  }

  private advanceToNextIncompleteParticipant(room: StoredRoom): boolean {
    if (this.allSquadsFull(room)) return false;
    const len = room.turnOrder.length;
    if (len === 0) return false;
    for (let step = 1; step <= len; step += 1) {
      const candidateIdx = (room.currentTurnIndex + step) % len;
      const candidateId = room.turnOrder[candidateIdx];
      const participant = room.participants.find((p) => p.id === candidateId);
      if (participant && this.countPicks(participant) < SQUAD_SLOTS.length) {
        room.currentTurnIndex = candidateIdx;
        return true;
      }
    }
    return false;
  }

  private computeNextParticipantId(room: StoredRoom): string | null {
    if (room.status !== 'active' && room.status !== 'paused') return null;
    const len = room.turnOrder.length;
    if (len < 2) return null;
    for (let step = 1; step <= len; step += 1) {
      const candidateIdx = (room.currentTurnIndex + step) % len;
      const candidateId = room.turnOrder[candidateIdx];
      const participant = room.participants.find((p) => p.id === candidateId);
      if (participant && this.countPicks(participant) < SQUAD_SLOTS.length) {
        return participant.id;
      }
    }
    return null;
  }

  private finalizeRoom(room: StoredRoom, completedNaturally: boolean, reason: string) {
    room.status = 'completed';
    room.completedAt = new Date().toISOString();
    room.completedNaturally = completedNaturally;
    room.currentPlayerId = null;

    const scoringInputs = room.participants.map((p) => {
      const hydrated = {} as Record<SquadSlot, PlayerRecord | null>;
      for (const slot of SQUAD_SLOTS) {
        const pid = p.squad[slot];
        hydrated[slot] = pid ? this.dataset.byId.get(pid) ?? null : null;
      }
      return { id: p.id, name: p.name, squad: hydrated };
    });

    room.scoring = computeDraftScoring(scoringInputs, room.format, completedNaturally);
    this.pushActivity(room, 'draft_completed', reason);
    this.schedulePersist();
  }

  public getRoom(code: string): StoredRoom | null {
    return this.rooms.get(code.trim().toUpperCase()) ?? null;
  }

  public setParticipantConnected(roomCode: string, participantId: string, connected: boolean) {
    const key = roomCode.toUpperCase();
    let set = this.presence.get(key);
    if (!set) {
      set = new Set();
      this.presence.set(key, set);
    }
    if (connected) {
      set.add(participantId);
    } else {
      set.delete(participantId);
    }
  }

  public isParticipantConnected(roomCode: string, participantId: string): boolean {
    return this.presence.get(roomCode.toUpperCase())?.has(participantId) ?? false;
  }

  public createRoom(params: {
    hostName: string;
    maxParticipants: number;
    passesPerParticipant: 2 | 3;
    format: CricketFormat;
  }): {
    room: StoredRoom;
    hostParticipantId: string;
    hostParticipantToken: string;
    hostToken: string;
  } {
    const cleanName = sanitizeDisplayName(params.hostName);
    if (!cleanName) {
      throw new Error('Display name is required.');
    }
    const maxParticipants = Math.min(8, Math.max(2, Math.round(params.maxParticipants)));
    const passesPerParticipant: 2 | 3 = params.passesPerParticipant === 3 ? 3 : 2;
    const format: CricketFormat = CRICKET_FORMATS.includes(params.format) ? params.format : 'odi';

    const code = makeRoomCode(this.rooms);
    const hostToken = makeToken();
    const hostParticipantId = makeId('p');
    const hostParticipantToken = makeToken();
    const now = new Date().toISOString();

    const room: StoredRoom = {
      code,
      hostToken,
      status: 'lobby',
      format,
      maxParticipants,
      passesPerParticipant,
      createdAt: now,
      startedAt: null,
      completedAt: null,
      completedNaturally: false,
      turnOrder: [],
      currentTurnIndex: 0,
      currentPlayerId: null,
      availablePoolIds: [...this.dataset.allIds],
      passedPlayerIds: [],
      pickedPlayerIds: [],
      participants: [
        {
          id: hostParticipantId,
          token: hostParticipantToken,
          name: cleanName,
          isHost: true,
          joinedAt: now,
          passesRemaining: passesPerParticipant,
          squad: createEmptySquad(),
        },
      ],
      activity: [],
      scoring: null,
      aiAnalysis: null,
    };

    this.pushActivity(
      room,
      'room_created',
      `${cleanName} created room ${code} (${FORMAT_LABELS[format]}, up to ${maxParticipants} managers, ${passesPerParticipant} passes each).`,
      { participantName: cleanName }
    );

    this.rooms.set(code, room);
    this.schedulePersist();

    return { room, hostParticipantId, hostParticipantToken, hostToken };
  }

  public joinOrReconnect(params: {
    roomCode: string;
    displayName?: string;
    participantToken?: string;
    hostToken?: string;
  }): { room: StoredRoom; participant: StoredParticipant; reconnected: boolean } {
    const room = this.getRoom(params.roomCode);
    if (!room) {
      throw new Error('Room not found. Double-check the 6-character room code.');
    }

    if (params.participantToken) {
      const existing = room.participants.find((p) => p.token === params.participantToken);
      if (existing) {
        if (params.hostToken && params.hostToken === room.hostToken) {
          existing.isHost = true;
        }
        this.pushActivity(room, 'player_reconnected', `${existing.name} reconnected to the draft room.`, {
          participantName: existing.name,
        });
        this.schedulePersist();
        return { room, participant: existing, reconnected: true };
      }
    }

    if (room.status !== 'lobby') {
      throw new Error('This draft is already underway. Only existing participants can reconnect.');
    }

    if (room.participants.length >= room.maxParticipants) {
      throw new Error(`This room is full (${room.maxParticipants}/${room.maxParticipants} managers).`);
    }

    const cleanName = sanitizeDisplayName(params.displayName ?? '');
    if (!cleanName) {
      throw new Error('Please enter a display name to join.');
    }

    const duplicateName = room.participants.some(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicateName) {
      throw new Error('That display name is already taken in this room.');
    }

    const participant: StoredParticipant = {
      id: makeId('p'),
      token: makeToken(),
      name: cleanName,
      isHost: Boolean(params.hostToken && params.hostToken === room.hostToken),
      joinedAt: new Date().toISOString(),
      passesRemaining: room.passesPerParticipant,
      squad: createEmptySquad(),
    };
    room.participants.push(participant);
    this.pushActivity(room, 'player_joined', `${cleanName} joined the room.`, {
      participantName: cleanName,
    });
    this.schedulePersist();
    return { room, participant, reconnected: false };
  }

  public startDraft(roomCode: string, participantId: string): StoredRoom {
    const room = this.getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    const actor = room.participants.find((p) => p.id === participantId);
    if (!actor || !actor.isHost) throw new Error('Only the host can start the draft.');
    if (room.status !== 'lobby') throw new Error('The draft has already started.');
    if (room.participants.length < 2) {
      throw new Error('At least 2 participants are required to start the draft.');
    }

    const startOffset = secureRandomInt(room.participants.length);
    const ordered: string[] = [];
    for (let i = 0; i < room.participants.length; i += 1) {
      ordered.push(room.participants[(startOffset + i) % room.participants.length].id);
    }

    room.turnOrder = ordered;
    room.currentTurnIndex = 0;
    room.status = 'active';
    room.startedAt = new Date().toISOString();
    room.currentPlayerId = this.drawNextPlayerId(room);

    const firstParticipant = room.participants.find((p) => p.id === ordered[0]);
    const orderNames = ordered
      .map((id) => room.participants.find((p) => p.id === id)?.name ?? 'Manager')
      .join(' → ');

    this.pushActivity(
      room,
      'draft_started',
      `Draft started! First pick randomly assigned to ${firstParticipant?.name ?? 'Manager'}. Fixed turn order: ${orderNames}.`
    );
    this.schedulePersist();
    return room;
  }

  public pauseDraft(roomCode: string, participantId: string): StoredRoom {
    const room = this.getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    const actor = room.participants.find((p) => p.id === participantId);
    if (!actor || !actor.isHost) throw new Error('Only the host can pause the draft.');
    if (room.status !== 'active') throw new Error('The draft is not currently active.');
    room.status = 'paused';
    this.pushActivity(room, 'draft_paused', `${actor.name} paused the draft.`, {
      participantName: actor.name,
    });
    this.schedulePersist();
    return room;
  }

  public resumeDraft(roomCode: string, participantId: string): StoredRoom {
    const room = this.getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    const actor = room.participants.find((p) => p.id === participantId);
    if (!actor || !actor.isHost) throw new Error('Only the host can resume the draft.');
    if (room.status !== 'paused') throw new Error('The draft is not paused.');
    room.status = 'active';
    this.pushActivity(room, 'draft_resumed', `${actor.name} resumed the draft.`, {
      participantName: actor.name,
    });
    this.schedulePersist();
    return room;
  }

  public endDraft(roomCode: string, participantId: string): StoredRoom {
    const room = this.getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    const actor = room.participants.find((p) => p.id === participantId);
    if (!actor || !actor.isHost) throw new Error('Only the host can end the game.');
    if (room.status === 'completed') return room;
    this.finalizeRoom(room, false, `${actor.name} ended the draft early. Final comparison generated from completed slots.`);
    return room;
  }

  public pickPlayer(roomCode: string, participantId: string, slot: SquadSlot, playerId: string): StoredRoom {
    const room = this.getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.status !== 'active') {
      throw new Error(room.status === 'paused' ? 'The draft is currently paused.' : 'The draft is not active.');
    }

    const currentTurnId = room.turnOrder[room.currentTurnIndex];
    if (currentTurnId !== participantId) {
      throw new Error('Wait your turn before picking.');
    }

    if (!SQUAD_SLOTS.includes(slot)) {
      throw new Error('Invalid squad slot.');
    }

    if (room.currentPlayerId !== playerId) {
      throw new Error('That player is no longer on the clock. Please refresh.');
    }

    const participant = room.participants.find((p) => p.id === participantId);
    if (!participant) throw new Error('Participant not found.');

    if (participant.squad[slot] !== null) {
      throw new Error(`${slot} is already permanently locked.`);
    }

    if (room.pickedPlayerIds.includes(playerId) || room.passedPlayerIds.includes(playerId)) {
      throw new Error('That player has already been removed from the pool.');
    }

    const player = this.dataset.byId.get(playerId);
    if (!player) throw new Error('Player record not found in dataset.');

    participant.squad[slot] = playerId;
    room.pickedPlayerIds.push(playerId);
    room.currentPlayerId = null;

    this.pushActivity(
      room,
      'pick_made',
      `${participant.name} drafted ${player.name} (${player.country}) into ${slot}.`,
      { participantName: participant.name, playerName: player.name, slot }
    );

    if (this.allSquadsFull(room)) {
      this.finalizeRoom(room, true, 'All 20-slot squads are complete! Statistical comparison is now live.');
      return room;
    }

    const nextPlayerId = this.drawNextPlayerId(room);
    if (!nextPlayerId) {
      this.finalizeRoom(room, false, 'Player pool exhausted. Final comparison generated.');
      return room;
    }

    this.advanceToNextIncompleteParticipant(room);
    room.currentPlayerId = nextPlayerId;
    this.schedulePersist();
    return room;
  }

  public passPlayer(roomCode: string, participantId: string, playerId: string): StoredRoom {
    const room = this.getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.status !== 'active') {
      throw new Error(room.status === 'paused' ? 'The draft is currently paused.' : 'The draft is not active.');
    }

    const currentTurnId = room.turnOrder[room.currentTurnIndex];
    if (currentTurnId !== participantId) {
      throw new Error('Wait your turn before passing.');
    }

    if (room.currentPlayerId !== playerId) {
      throw new Error('That player is no longer on the clock.');
    }

    const participant = room.participants.find((p) => p.id === participantId);
    if (!participant) throw new Error('Participant not found.');
    if (participant.passesRemaining <= 0) {
      throw new Error('No passes remaining.');
    }

    const player = this.dataset.byId.get(playerId);
    if (!player) throw new Error('Player record not found.');

    participant.passesRemaining -= 1;
    room.passedPlayerIds.push(playerId);
    room.currentPlayerId = null;

    this.pushActivity(
      room,
      'player_passed',
      `${participant.name} passed on ${player.name} (${player.country}) — removed from pool (${participant.passesRemaining} pass${participant.passesRemaining === 1 ? '' : 'es'} left).`,
      { participantName: participant.name, playerName: player.name }
    );

    const nextPlayerId = this.drawNextPlayerId(room);
    if (!nextPlayerId) {
      this.finalizeRoom(room, false, 'Player pool exhausted after pass. Final comparison generated.');
      return room;
    }

    this.advanceToNextIncompleteParticipant(room);
    room.currentPlayerId = nextPlayerId;
    this.schedulePersist();
    return room;
  }

  public saveAIAnalysis(roomCode: string, analysis: DraftAIAnalysis): StoredRoom {
    const room = this.getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    room.aiAnalysis = analysis;
    this.schedulePersist();
    return room;
  }

  public toPublicState(room: StoredRoom): RoomPublicState {
    const currentParticipantId =
      room.status === 'active' || room.status === 'paused'
        ? room.turnOrder[room.currentTurnIndex] ?? null
        : null;

    const currentPlayerRecord = room.currentPlayerId
      ? this.dataset.byId.get(room.currentPlayerId) ?? null
      : null;

    const participants: ParticipantPublic[] = room.participants.map((p) => {
      const squadCards = {} as Record<SquadSlot, DraftPlayerCard | null>;
      let picksCount = 0;
      for (const slot of SQUAD_SLOTS) {
        const pid = p.squad[slot];
        if (pid) {
          const rec = this.dataset.byId.get(pid);
          squadCards[slot] = rec ? toDraftPlayerCard(rec, room.format) : null;
          if (squadCards[slot]) picksCount += 1;
        } else {
          squadCards[slot] = null;
        }
      }

      return {
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        connected: this.isParticipantConnected(room.code, p.id),
        joinedAt: p.joinedAt,
        passesRemaining: p.passesRemaining,
        picksCount,
        squad: squadCards,
      };
    });

    const totalTargetPicks =
      (room.status === 'lobby' ? room.maxParticipants : room.participants.length) *
      SQUAD_SLOTS.length;

    return {
      code: room.code,
      status: room.status,
      format: room.format,
      maxParticipants: room.maxParticipants,
      passesPerParticipant: room.passesPerParticipant,
      createdAt: room.createdAt,
      startedAt: room.startedAt,
      completedAt: room.completedAt,
      completedNaturally: room.completedNaturally,
      turnOrder: [...room.turnOrder],
      currentTurnIndex: room.currentTurnIndex,
      currentParticipantId,
      nextParticipantId: this.computeNextParticipantId(room),
      currentPlayer: currentPlayerRecord
        ? toDraftPlayerCard(currentPlayerRecord, room.format)
        : null,
      remainingPoolCount: room.availablePoolIds.length,
      totalDatasetCount: this.dataset.allIds.length,
      passedCount: room.passedPlayerIds.length,
      pickedCount: room.pickedPlayerIds.length,
      totalTargetPicks,
      participants,
      activity: room.activity.slice(0, 60),
      scoring: room.status === 'completed' ? room.scoring : null,
      aiAnalysis: room.status === 'completed' ? room.aiAnalysis : null,
    };
  }
}
