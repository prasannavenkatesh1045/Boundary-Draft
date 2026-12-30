import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientWSMessage,
  RoomPublicState,
  SavedSession,
  ServerWSMessage,
  SquadSlot,
} from '../shared/types.ts';

export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

const SESSION_KEY_PREFIX = 'boundary_draft_session_';

export function saveRoomSession(session: SavedSession) {
  try {
    localStorage.setItem(`${SESSION_KEY_PREFIX}${session.roomCode.toUpperCase()}`, JSON.stringify(session));
    localStorage.setItem('boundary_draft_last_room', session.roomCode.toUpperCase());
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRoomSession(roomCode: string): SavedSession | null {
  try {
    const raw = localStorage.getItem(`${SESSION_KEY_PREFIX}${roomCode.toUpperCase()}`);
    if (!raw) return null;
    return JSON.parse(raw) as SavedSession;
  } catch {
    return null;
  }
}

export function getLastRoomCode(): string | null {
  try {
    return localStorage.getItem('boundary_draft_last_room');
  } catch {
    return null;
  }
}

export function clearRoomSession(roomCode: string) {
  try {
    localStorage.removeItem(`${SESSION_KEY_PREFIX}${roomCode.toUpperCase()}`);
    const last = localStorage.getItem('boundary_draft_last_room');
    if (last && last.toUpperCase() === roomCode.toUpperCase()) {
      localStorage.removeItem('boundary_draft_last_room');
    }
  } catch {
    // Ignore storage errors
  }
}

interface ConnectParams {
  roomCode: string;
  displayName?: string;
  participantToken?: string;
  hostToken?: string;
}

export function useRoomSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const connectParamsRef = useRef<ConnectParams | null>(null);
  const manualCloseRef = useRef(false);
  const attemptRef = useRef(0);

  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [room, setRoom] = useState<RoomPublicState | null>(null);
  const [session, setSession] = useState<SavedSession | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (pingTimerRef.current) {
      clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
  }, []);

  const disconnect = useCallback(() => {
    manualCloseRef.current = true;
    clearTimers();
    connectParamsRef.current = null;
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setConnectionState('idle');
    setRoom(null);
    setSession(null);
    setError(null);
  }, [clearTimers]);

  const sendMessage = useCallback((msg: ClientWSMessage) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setError('Connection interrupted. Reconnecting to draft server...');
      return false;
    }
    wsRef.current.send(JSON.stringify(msg));
    return true;
  }, []);

  const openSocket = useCallback(
    (params: ConnectParams, isReconnect: boolean) => {
      clearTimers();
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }

      manualCloseRef.current = false;
      connectParamsRef.current = params;
      setConnectionState(isReconnect ? 'reconnecting' : 'connecting');

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        attemptRef.current = 0;
        setConnectionState('connected');
        setError(null);

        const stored = loadRoomSession(params.roomCode);
        const joinPayload: ClientWSMessage = {
          type: 'join_room',
          roomCode: params.roomCode.toUpperCase(),
          displayName: params.displayName ?? stored?.displayName,
          participantToken: params.participantToken ?? stored?.participantToken,
          hostToken: params.hostToken ?? stored?.hostToken,
        };
        ws.send(JSON.stringify(joinPayload));

        pingTimerRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        let msg: ServerWSMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerWSMessage;
        } catch {
          return;
        }

        if (msg.type === 'session') {
          const existing = loadRoomSession(msg.roomCode);
          const nextSession: SavedSession = {
            roomCode: msg.roomCode,
            participantId: msg.participantId,
            participantToken: msg.participantToken,
            hostToken: params.hostToken ?? existing?.hostToken,
            displayName: params.displayName ?? existing?.displayName ?? 'Manager',
          };
          saveRoomSession(nextSession);
          setSession(nextSession);
          setError(null);
          if (connectParamsRef.current) {
            connectParamsRef.current = {
              ...connectParamsRef.current,
              participantToken: msg.participantToken,
              hostToken: nextSession.hostToken,
              displayName: nextSession.displayName,
            };
          }
        } else if (msg.type === 'room_state') {
          setRoom(msg.room);
          setError(null);
        } else if (msg.type === 'error') {
          setError(msg.message);
        }
      };

      ws.onclose = () => {
        clearTimers();
        if (manualCloseRef.current || !connectParamsRef.current) {
          setConnectionState('disconnected');
          return;
        }
        attemptRef.current += 1;
        if (attemptRef.current > 10) {
          setConnectionState('disconnected');
          setError('Lost connection to the draft room. Click reconnect to try again.');
          return;
        }
        const delay = Math.min(8000, 600 * Math.pow(1.5, attemptRef.current - 1));
        setConnectionState('reconnecting');
        reconnectTimerRef.current = setTimeout(() => {
          if (connectParamsRef.current && !manualCloseRef.current) {
            openSocket(connectParamsRef.current, true);
          }
        }, delay);
      };

      ws.onerror = () => {
        // Error handling is finalized in onclose
      };
    },
    [clearTimers]
  );

  const connect = useCallback(
    (params: ConnectParams) => {
      setError(null);
      openSocket(params, false);
    },
    [openSocket]
  );

  const retryConnect = useCallback(() => {
    if (connectParamsRef.current) {
      attemptRef.current = 0;
      openSocket(connectParamsRef.current, true);
    }
  }, [openSocket]);

  useEffect(() => {
    return () => {
      manualCloseRef.current = true;
      clearTimers();
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [clearTimers]);

  const startDraft = useCallback(() => sendMessage({ type: 'start_draft' }), [sendMessage]);
  const pauseDraft = useCallback(() => sendMessage({ type: 'pause_draft' }), [sendMessage]);
  const resumeDraft = useCallback(() => sendMessage({ type: 'resume_draft' }), [sendMessage]);
  const endDraft = useCallback(() => sendMessage({ type: 'end_draft' }), [sendMessage]);
  const pickPlayer = useCallback(
    (slot: SquadSlot, playerId: string) => sendMessage({ type: 'pick_player', slot, playerId }),
    [sendMessage]
  );
  const passPlayer = useCallback(
    (playerId: string) => sendMessage({ type: 'pass_player', playerId }),
    [sendMessage]
  );

  return {
    connectionState,
    room,
    session,
    error,
    clearError: () => setError(null),
    connect,
    disconnect,
    retryConnect,
    startDraft,
    pauseDraft,
    resumeDraft,
    endDraft,
    pickPlayer,
    passPlayer,
  };
}
