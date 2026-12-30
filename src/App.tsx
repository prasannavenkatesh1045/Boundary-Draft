import { useEffect, useState } from 'react';
import { X, RefreshCw } from 'lucide-react';
import { Header } from './components/Header.tsx';
import { HomeView } from './components/HomeView.tsx';
import { LobbyView } from './components/LobbyView.tsx';
import { DraftArena } from './components/DraftArena.tsx';
import { ResultsView } from './components/ResultsView.tsx';
import { RulesModal } from './components/RulesModal.tsx';
import { DataNoticeModal } from './components/DataNoticeModal.tsx';
import { ConfirmModal } from './components/ConfirmModal.tsx';
import {
  clearRoomSession,
  getLastRoomCode,
  loadRoomSession,
  saveRoomSession,
  useRoomSocket,
} from './hooks/useRoomSocket.ts';
import type { CricketFormat, SavedSession } from './shared/types.ts';

function readRoomFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('room');
  if (!code) return null;
  const cleaned = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return cleaned.length === 6 ? cleaned : null;
}

function setUrlRoomParam(code: string | null) {
  const url = new URL(window.location.href);
  if (code) {
    url.searchParams.set('room', code.toUpperCase());
  } else {
    url.searchParams.delete('room');
  }
  window.history.replaceState({}, '', url.toString());
}

export default function App() {
  const socket = useRoomSocket();
  const [urlRoomCode] = useState<string | null>(() => readRoomFromUrl());
  const [resumableSession, setResumableSession] = useState<SavedSession | null>(() => {
    const code = readRoomFromUrl() ?? getLastRoomCode();
    return code ? loadRoomSession(code) : null;
  });
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    if (urlRoomCode) {
      const saved = loadRoomSession(urlRoomCode);
      if (saved) {
        socket.connect({
          roomCode: saved.roomCode,
          displayName: saved.displayName,
          participantToken: saved.participantToken,
          hostToken: saved.hostToken,
        });
      }
    }
    // Run once on initial mount for share-link auto-reconnect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateRoom = async (params: {
    hostName: string;
    maxParticipants: number;
    passesPerParticipant: 2 | 3;
    format: CricketFormat;
  }) => {
    setCreatingRoom(true);
    setBannerError(null);
    try {
      const resp = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = (await resp.json()) as {
        roomCode?: string;
        hostToken?: string;
        participantId?: string;
        participantToken?: string;
        error?: string;
      };
      if (!resp.ok || !data.roomCode || !data.participantId || !data.participantToken) {
        throw new Error(data.error ?? 'Failed to create draft room.');
      }

      const saved: SavedSession = {
        roomCode: data.roomCode,
        participantId: data.participantId,
        participantToken: data.participantToken,
        hostToken: data.hostToken,
        displayName: params.hostName,
      };
      saveRoomSession(saved);
      setUrlRoomParam(data.roomCode);
      setResumableSession(null);

      socket.connect({
        roomCode: data.roomCode,
        displayName: params.hostName,
        participantToken: data.participantToken,
        hostToken: data.hostToken,
      });
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to create room.');
      throw err;
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinRoom = (params: { roomCode: string; displayName: string }) => {
    setBannerError(null);
    const saved = loadRoomSession(params.roomCode);
    setUrlRoomParam(params.roomCode);
    setResumableSession(null);
    socket.connect({
      roomCode: params.roomCode,
      displayName: params.displayName,
      participantToken: saved?.participantToken,
      hostToken: saved?.hostToken,
    });
  };

  const handleResumeSession = (session: SavedSession) => {
    setBannerError(null);
    setUrlRoomParam(session.roomCode);
    setResumableSession(null);
    socket.connect({
      roomCode: session.roomCode,
      displayName: session.displayName,
      participantToken: session.participantToken,
      hostToken: session.hostToken,
    });
  };

  const handleLeaveRoom = () => {
    const code = socket.room?.code;
    socket.disconnect();
    setUrlRoomParam(null);
    if (code) {
      setResumableSession(loadRoomSession(code));
    }
  };

  const handleStartNewRoom = () => {
    const code = socket.room?.code;
    if (code) clearRoomSession(code);
    socket.disconnect();
    setUrlRoomParam(null);
    setResumableSession(null);
  };

  const activeError = bannerError ?? socket.error;
  const currentUserId = socket.session?.participantId ?? null;

  return (
    <div className="flex min-h-screen flex-col text-slate-100">
      <Header
        room={socket.room}
        connectionState={socket.connectionState}
        onOpenRules={() => setRulesOpen(true)}
        onOpenAudit={() => setAuditOpen(true)}
        onLeaveRoom={handleLeaveRoom}
        onGoHome={() => {
          if (socket.room) {
            handleLeaveRoom();
          }
        }}
      />

      {activeError && socket.room && (
        <div className="mx-auto mt-3 flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex flex-1 items-center justify-between gap-3 rounded-lg border border-rose-500/40 bg-rose-950/35 px-4 py-2.5 text-sm text-rose-200">
            <span>{activeError}</span>
            <div className="flex items-center gap-2">
              {socket.connectionState === 'disconnected' && (
                <button
                  type="button"
                  onClick={socket.retryConnect}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-rose-400/40 px-2.5 text-xs font-semibold hover:bg-rose-900/40"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reconnect
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setBannerError(null);
                  socket.clearError();
                }}
                aria-label="Dismiss error"
                className="p-1 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {!socket.room ? (
        <HomeView
          initialJoinCode={urlRoomCode ?? undefined}
          resumableSession={resumableSession}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onResumeSession={handleResumeSession}
          onDismissResume={() => {
            if (resumableSession) clearRoomSession(resumableSession.roomCode);
            setResumableSession(null);
          }}
          isBusy={creatingRoom || socket.connectionState === 'connecting'}
          error={activeError}
        />
      ) : socket.room.status === 'lobby' ? (
        <LobbyView
          room={socket.room}
          currentUserId={currentUserId}
          onStartDraft={socket.startDraft}
          onRequestEnd={() => setConfirmEndOpen(true)}
        />
      ) : socket.room.status === 'completed' ? (
        <ResultsView room={socket.room} onStartNewRoom={handleStartNewRoom} />
      ) : (
        <DraftArena
          room={socket.room}
          currentUserId={currentUserId}
          onPickPlayer={socket.pickPlayer}
          onPassPlayer={socket.passPlayer}
          onPause={socket.pauseDraft}
          onResume={socket.resumeDraft}
          onRequestEnd={() => setConfirmEndOpen(true)}
        />
      )}

      <footer className="mt-auto border-t border-slate-900 px-4 py-5 text-center text-xs text-slate-500">
        <span>Boundary Draft · 300 audited international cricketers · Cricsheet (ODC-BY 1.0) · </span>
        <button
          type="button"
          onClick={() => setAuditOpen(true)}
          className="text-slate-400 underline underline-offset-2 hover:text-sky-300"
        >
          Sources & audit notes
        </button>
      </footer>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <DataNoticeModal open={auditOpen} onClose={() => setAuditOpen(false)} />

      <ConfirmModal
        open={confirmEndOpen}
        title="End Draft Early?"
        description="This immediately concludes the draft for all managers in the room and generates the final statistical comparison from currently filled slots."
        confirmLabel="End Draft Now"
        tone="danger"
        onConfirm={() => {
          setConfirmEndOpen(false);
          socket.endDraft();
        }}
        onCancel={() => setConfirmEndOpen(false)}
      />
    </div>
  );
}
