import { Check, Copy, Crown, Play, Users, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { FORMAT_LABELS, type RoomPublicState } from '../shared/types.ts';

interface LobbyViewProps {
  room: RoomPublicState;
  currentUserId: string | null;
  onStartDraft: () => void;
  onRequestEnd: () => void;
}

export function LobbyView({
  room,
  currentUserId,
  onStartDraft,
  onRequestEnd,
}: LobbyViewProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const me = room.participants.find((p) => p.id === currentUserId);
  const isHost = Boolean(me?.isHost);
  const canStart = isHost && room.participants.length >= 2;
  const shareUrl = `${window.location.origin}/?room=${room.code}`;

  const copyText = async (value: string, kind: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === 'link') {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      } else {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      }
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-8 sm:px-6 lg:py-12">
      <div className="grid gap-8 lg:grid-cols-12">
        <section className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-6 sm:p-8">
            <p className="text-xs font-semibold tracking-[0.2em] text-sky-400 uppercase">
              Pre-Draft Lobby · {FORMAT_LABELS[room.format]} Format
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-400">Share Room Code</div>
                <div className="font-mono-tabular mt-1 text-4xl font-bold tracking-[0.22em] text-slate-50 sm:text-5xl">
                  {room.code}
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => copyText(room.code, 'code')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-[#070C17] px-4 text-xs font-semibold text-slate-100 hover:border-sky-400/60"
                >
                  {copiedCode ? (
                    <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  )}
                  {copiedCode ? 'Copied Code' : 'Copy Code'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(shareUrl, 'link')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/10 px-4 text-xs font-semibold text-sky-200 hover:bg-sky-500/20"
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copiedLink ? 'Link Copied' : 'Copy Invite Link'}
                </button>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-slate-800/80 pt-5 text-sm">
              <div>
                <div className="text-xs text-slate-400">Format</div>
                <div className="mt-1 font-semibold text-slate-100">
                  {FORMAT_LABELS[room.format]}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Capacity</div>
                <div className="font-mono-tabular mt-1 font-semibold text-slate-100">
                  {room.participants.length} / {room.maxParticipants}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Passes Each</div>
                <div className="font-mono-tabular mt-1 font-semibold text-violet-300">
                  {room.passesPerParticipant}
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {isHost ? (
                <>
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={onStartDraft}
                    className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2.5 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 px-6 text-sm font-bold tracking-wide text-slate-950 uppercase transition-all hover:from-sky-400 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    {canStart
                      ? `Start Draft (${room.participants.length} Managers)`
                      : 'Waiting for at least 2 managers'}
                  </button>
                  <button
                    type="button"
                    onClick={onRequestEnd}
                    className="min-h-[50px] rounded-lg border border-slate-700 px-4 text-xs font-semibold text-slate-300 hover:border-rose-500/50 hover:text-rose-200"
                  >
                    Close Room
                  </button>
                </>
              ) : (
                <div className="w-full rounded-lg border border-slate-800 bg-[#060B15] px-4 py-3.5 text-sm text-slate-300">
                  Waiting for the host to launch the draft. The first picker is selected randomly once play begins.
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-6">
            <h2 className="font-display text-xl font-bold tracking-wide text-slate-100 uppercase">
              Room Activity
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {room.activity.slice(0, 8).map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-start justify-between gap-3 border-b border-slate-800/60 pb-2.5 text-slate-300 last:border-0 last:pb-0"
                >
                  <span>{ev.message}</span>
                  <span className="font-mono-tabular shrink-0 text-[11px] text-slate-500">
                    {new Date(ev.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <aside className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <h2 className="font-display text-2xl font-bold tracking-wide text-slate-50 uppercase">
                  Managers Joined
                </h2>
              </div>
              <span className="font-mono-tabular text-sm text-slate-400">
                {room.participants.length}/{room.maxParticipants}
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {room.participants.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                    p.id === currentUserId
                      ? 'border-sky-500/40 bg-sky-950/20'
                      : 'border-slate-800 bg-[#060B15]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tabular flex h-8 w-8 items-center justify-center rounded-md bg-slate-800/90 text-xs font-semibold text-slate-300">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2 font-semibold text-slate-100">
                        <span>{p.name}</span>
                        {p.isHost && (
                          <Crown className="h-3.5 w-3.5 text-amber-400" aria-label="Host" />
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        {p.id === currentUserId ? 'You' : p.isHost ? 'Room Host' : 'Manager'} ·{' '}
                        {p.passesRemaining} passes
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    {p.connected ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                        Online
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                        Away
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {Array.from({
                length: Math.max(0, room.maxParticipants - room.participants.length),
              }).map((_, i) => (
                <div
                  key={`open_${i}`}
                  className="flex items-center gap-3 rounded-lg border border-dashed border-slate-800 px-4 py-3 text-xs text-slate-500"
                >
                  <span className="font-mono-tabular flex h-8 w-8 items-center justify-center rounded-md border border-dashed border-slate-800 text-slate-600">
                    {room.participants.length + i + 1}
                  </span>
                  <span>Open seat — share room code {room.code}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
