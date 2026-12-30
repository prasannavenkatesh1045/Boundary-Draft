import {
  Crown,
  Pause,
  Play,
  Square,
  Wifi,
  WifiOff,
  Check,
  Copy,
  Activity,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  FORMAT_LABELS,
  type RoomPublicState,
  type SquadSlot,
} from '../shared/types.ts';
import { PlayerCard } from './PlayerCard.tsx';
import { SquadBoard } from './SquadBoard.tsx';
import { ConfirmModal } from './ConfirmModal.tsx';

interface DraftArenaProps {
  room: RoomPublicState;
  currentUserId: string | null;
  onPickPlayer: (slot: SquadSlot, playerId: string) => void;
  onPassPlayer: (playerId: string) => void;
  onPause: () => void;
  onResume: () => void;
  onRequestEnd: () => void;
}

export function DraftArena({
  room,
  currentUserId,
  onPickPlayer,
  onPassPlayer,
  onPause,
  onResume,
  onRequestEnd,
}: DraftArenaProps) {
  const [viewedParticipantId, setViewedParticipantId] = useState<string>(
    currentUserId ?? room.participants[0]?.id ?? ''
  );
  const [pendingSlot, setPendingSlot] = useState<SquadSlot | null>(null);
  const [confirmPassOpen, setConfirmPassOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const me = room.participants.find((p) => p.id === currentUserId) ?? null;
  const isHost = Boolean(me?.isHost);
  const isPaused = room.status === 'paused';
  const isMyTurn = Boolean(currentUserId && room.currentParticipantId === currentUserId);
  const activePicker = room.participants.find((p) => p.id === room.currentParticipantId) ?? null;
  const nextPicker = room.participants.find((p) => p.id === room.nextParticipantId) ?? null;

  const viewedParticipant =
    room.participants.find((p) => p.id === viewedParticipantId) ??
    me ??
    room.participants[0];

  const orderedParticipants = useMemo(() => {
    if (room.turnOrder.length === 0) return room.participants;
    return room.turnOrder
      .map((id) => room.participants.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [room.turnOrder, room.participants]);

  const progressPct =
    room.totalTargetPicks > 0
      ? Math.min(100, Math.round((room.pickedCount / room.totalTargetPicks) * 100))
      : 0;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?room=${room.code}`);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSelectSlot = (slot: SquadSlot) => {
    if (!isMyTurn || isPaused || !room.currentPlayer) return;
    setPendingSlot(slot);
  };

  const handleConfirmPick = () => {
    if (!pendingSlot || !room.currentPlayer) return;
    onPickPlayer(pendingSlot, room.currentPlayer.player_id);
    setPendingSlot(null);
  };

  const handleConfirmPass = () => {
    if (!room.currentPlayer) return;
    onPassPlayer(room.currentPlayer.player_id);
    setConfirmPassOpen(false);
    setPendingSlot(null);
  };

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-5 sm:px-6 lg:py-6">
      <section className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div>
              <div className="text-[11px] font-semibold tracking-[0.16em] text-slate-400 uppercase">
                {isPaused ? 'Draft Paused' : isMyTurn ? 'Your Turn · On The Clock' : 'On The Clock'}
              </div>
              <div
                className={`font-display mt-0.5 text-3xl font-extrabold leading-none tracking-wide uppercase ${
                  isPaused
                    ? 'text-amber-300'
                    : isMyTurn
                      ? 'text-sky-300'
                      : 'text-slate-50'
                }`}
              >
                {activePicker?.name ?? '—'}
                {isMyTurn && !isPaused ? ' (You)' : ''}
              </div>
            </div>

            <div className="hidden h-9 w-px bg-slate-800 sm:block" />

            <div>
              <div className="text-[11px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
                Next Up (Fixed Cycle)
              </div>
              <div className="mt-0.5 text-sm font-semibold text-slate-200">
                {nextPicker?.name ?? 'Final pick'}
              </div>
            </div>

            <div className="hidden h-9 w-px bg-slate-800 sm:block" />

            <div className="flex items-center gap-5 text-xs">
              <div>
                <div className="text-slate-500 uppercase">Format</div>
                <div className="font-semibold text-slate-100">{FORMAT_LABELS[room.format]}</div>
              </div>
              <div>
                <div className="text-slate-500 uppercase">Pool Left</div>
                <div className="font-mono-tabular font-semibold text-slate-100">
                  {room.remainingPoolCount}
                </div>
              </div>
              <div>
                <div className="text-slate-500 uppercase">Passed</div>
                <div className="font-mono-tabular font-semibold text-violet-300">
                  {room.passedCount}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-700 bg-[#060B15] px-3.5 text-xs font-semibold text-slate-200 hover:border-sky-400/60"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              )}
              {copiedLink ? 'Invite Copied' : `Share ${room.code}`}
            </button>

            {isHost && (
              <>
                {isPaused ? (
                  <button
                    type="button"
                    onClick={onResume}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 text-xs font-bold text-slate-950 uppercase hover:bg-emerald-400"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    Resume
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onPause}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3.5 text-xs font-semibold text-amber-200 uppercase hover:bg-amber-500/20"
                  >
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    Pause
                  </button>
                )}
                <button
                  type="button"
                  onClick={onRequestEnd}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 text-xs font-semibold text-rose-200 uppercase hover:bg-rose-950/60"
                >
                  <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                  End Draft
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
            <span>
              Draft Progress — Pick{' '}
              <span className="font-mono-tabular text-slate-200">{room.pickedCount}</span> of{' '}
              <span className="font-mono-tabular text-slate-200">{room.totalTargetPicks}</span>
            </span>
            <span className="font-mono-tabular text-sky-300">{progressPct}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800/90">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 via-blue-500 to-violet-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </section>

      {isPaused && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 px-4 py-3 text-sm text-amber-200">
          The host has paused the draft. Picks and passes are temporarily locked until resumed.
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          {room.currentPlayer ? (
            <PlayerCard
              player={room.currentPlayer}
              isMyTurn={isMyTurn}
              isPaused={isPaused}
              passesRemaining={me?.passesRemaining ?? 0}
              onRequestPass={() => setConfirmPassOpen(true)}
            />
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-8 text-center text-sm text-slate-400">
              Drawing next player...
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 pb-2">
            {room.participants.map((p) => {
              const active = viewedParticipant?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setViewedParticipantId(p.id)}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-sky-400/70 bg-sky-500/15 text-sky-100'
                      : 'border-slate-800 bg-[#0A1120] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  <span>{p.id === currentUserId ? `${p.name} (You)` : p.name}</span>
                  <span className="font-mono-tabular text-[11px] opacity-80">
                    {p.picksCount}/20
                  </span>
                </button>
              );
            })}
          </div>

          {viewedParticipant && (
            <SquadBoard
              participant={viewedParticipant}
              isOwnSquad={viewedParticipant.id === currentUserId}
              canPick={isMyTurn && !isPaused && Boolean(room.currentPlayer)}
              selectedSlot={pendingSlot}
              onSelectSlot={handleSelectSlot}
            />
          )}
        </div>

        <aside className="space-y-5 xl:col-span-4">
          <section className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4 sm:p-5">
            <h3 className="font-display border-b border-slate-800 pb-3 text-xl font-bold tracking-wide text-slate-50 uppercase">
              Turn Order & Passes
            </h3>
            <div className="mt-3 space-y-2">
              {orderedParticipants.map((p, idx) => {
                const isPicking = p.id === room.currentParticipantId;
                const isNext = p.id === room.nextParticipantId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setViewedParticipantId(p.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                      isPicking
                        ? 'border-sky-400/80 bg-sky-500/10'
                        : 'border-slate-800 bg-[#060B15] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                          isPicking
                            ? 'bg-sky-400 text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
                          <span className="truncate">{p.name}</span>
                          {p.isHost && (
                            <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {isPicking
                            ? 'On the clock'
                            : isNext
                              ? 'Next turn'
                              : `${p.picksCount}/20 drafted`}{' '}
                          · {p.passesRemaining} pass{p.passesRemaining === 1 ? '' : 'es'}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0">
                      {p.connected ? (
                        <Wifi className="h-3.5 w-3.5 text-emerald-400" aria-label="Online" />
                      ) : (
                        <WifiOff className="h-3.5 w-3.5 text-slate-500" aria-label="Reconnecting / Offline" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4 sm:p-5">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <Activity className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <h3 className="font-display text-xl font-bold tracking-wide text-slate-50 uppercase">
                Live Activity Feed
              </h3>
            </div>
            <ul className="mt-3 max-h-[380px] space-y-2.5 overflow-y-auto pr-1 text-xs leading-relaxed">
              {room.activity.map((ev) => (
                <li
                  key={ev.id}
                  className="border-b border-slate-800/60 pb-2.5 text-slate-300 last:border-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="font-medium uppercase tracking-wider">
                      {ev.type.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono-tabular">
                      {new Date(ev.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-200">{ev.message}</p>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <ConfirmModal
        open={Boolean(pendingSlot && room.currentPlayer)}
        title="Confirm Squad Pick"
        description={`Assign ${room.currentPlayer?.name ?? ''} (${room.currentPlayer?.country ?? ''}) to ${pendingSlot ?? ''}?`}
        detail="Once confirmed, this slot is permanently locked and cannot be moved or replaced. This player is also removed from the room pool."
        confirmLabel="Lock Pick"
        tone="primary"
        onConfirm={handleConfirmPick}
        onCancel={() => setPendingSlot(null)}
      />

      <ConfirmModal
        open={confirmPassOpen && Boolean(room.currentPlayer)}
        title="Confirm Pass"
        description={`Use 1 pass to reject ${room.currentPlayer?.name ?? ''} (${room.currentPlayer?.country ?? ''})?`}
        detail={`This permanently removes ${room.currentPlayer?.name ?? 'this player'} from the draft pool and immediately moves to the next manager. You will have ${Math.max(0, (me?.passesRemaining ?? 1) - 1)} pass(es) remaining.`}
        confirmLabel="Use Pass"
        tone="amber"
        onConfirm={handleConfirmPass}
        onCancel={() => setConfirmPassOpen(false)}
      />
    </main>
  );
}
