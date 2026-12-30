import { ArrowRight, Plus, Users, RotateCcw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  CRICKET_FORMATS,
  FORMAT_LABELS,
  type CricketFormat,
  type SavedSession,
} from '../shared/types.ts';

interface HomeViewProps {
  initialJoinCode?: string;
  resumableSession: SavedSession | null;
  onCreateRoom: (params: {
    hostName: string;
    maxParticipants: number;
    passesPerParticipant: 2 | 3;
    format: CricketFormat;
  }) => Promise<void>;
  onJoinRoom: (params: { roomCode: string; displayName: string }) => void;
  onResumeSession: (session: SavedSession) => void;
  onDismissResume: () => void;
  isBusy: boolean;
  error: string | null;
}

export function HomeView({
  initialJoinCode,
  resumableSession,
  onCreateRoom,
  onJoinRoom,
  onResumeSession,
  onDismissResume,
  isBusy,
  error,
}: HomeViewProps) {
  const [mode, setMode] = useState<'create' | 'join'>(initialJoinCode ? 'join' : 'create');
  const [hostName, setHostName] = useState('');
  const [maxParticipants, setMaxParticipants] = useState(4);
  const [passes, setPasses] = useState<2 | 3>(2);
  const [format, setFormat] = useState<CricketFormat>('odi');

  const [joinCode, setJoinCode] = useState((initialJoinCode ?? '').toUpperCase());
  const [joinName, setJoinName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!hostName.trim()) {
      setLocalError('Enter your manager display name to create a room.');
      return;
    }
    try {
      await onCreateRoom({
        hostName: hostName.trim(),
        maxParticipants,
        passesPerParticipant: passes,
        format,
      });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to create room.');
    }
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleaned = joinCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (cleaned.length !== 6) {
      setLocalError('Enter a valid 6-character room code.');
      return;
    }
    if (!joinName.trim()) {
      setLocalError('Enter your display name to join the room.');
      return;
    }
    onJoinRoom({ roomCode: cleaned, displayName: joinName.trim() });
  };

  const shownError = localError ?? error;

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-center px-4 py-10 sm:px-6 lg:py-16">
      <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
        <section className="space-y-7 lg:col-span-6 lg:pt-6">
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-[0.2em] text-sky-400 uppercase">
              All-Time International Cricket · Live Multiplayer
            </p>
            <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-slate-50 uppercase sm:text-6xl lg:text-7xl">
              Build your 20-slot cricket squad
              <span className="block bg-gradient-to-r from-sky-400 via-blue-400 to-violet-400 bg-clip-text text-transparent">
                pick by blind pick
              </span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Step into a live room with 2 to 8 friends. Draft randomly drawn internationals from an audited 300-player pool into 20 fixed slots — no ratings revealed until the final whistle.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 border-y border-slate-800/80 py-5">
            <div>
              <div className="font-mono-tabular text-2xl font-semibold text-slate-50 sm:text-3xl">
                300
              </div>
              <div className="mt-1 text-xs text-slate-400">Audited cricketers</div>
            </div>
            <div>
              <div className="font-mono-tabular text-2xl font-semibold text-slate-50 sm:text-3xl">
                20
              </div>
              <div className="mt-1 text-xs text-slate-400">Locked squad slots</div>
            </div>
            <div>
              <div className="font-mono-tabular text-2xl font-semibold text-slate-50 sm:text-3xl">
                2–8
              </div>
              <div className="mt-1 text-xs text-slate-400">Live managers</div>
            </div>
          </div>

          <div className="space-y-2 text-sm text-slate-400">
            <p>
              <strong className="font-semibold text-slate-200">Fixed cycle turns</strong> — random first pick, repeating order, zero turn timer, full reconnect safety.
            </p>
            <p>
              <strong className="font-semibold text-slate-200">Honest data scope</strong> — missing pre-2002 records and unverified figures stay explicitly labeled; zero invented stats or photos.
            </p>
          </div>

          {resumableSession && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-sky-500/30 bg-sky-950/20 px-4 py-3.5">
              <div className="text-sm">
                <div className="font-medium text-sky-200">
                  Reconnect to room{' '}
                  <span className="font-mono-tabular font-semibold tracking-wider">
                    {resumableSession.roomCode}
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  Saved session as {resumableSession.displayName}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onDismissResume}
                  className="min-h-[40px] rounded-lg px-3 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={() => onResumeSession(resumableSession)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reconnect
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-6 lg:pl-6">
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0A1120]/95 shadow-[0_24px_80px_-24px_rgba(37,99,235,0.28)]">
            <div className="grid grid-cols-2 border-b border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('create');
                  setLocalError(null);
                }}
                className={`flex min-h-[54px] items-center justify-center gap-2 border-b-2 text-sm font-semibold transition-colors ${
                  mode === 'create'
                    ? 'border-sky-400 bg-sky-500/5 text-slate-50'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Room
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('join');
                  setLocalError(null);
                }}
                className={`flex min-h-[54px] items-center justify-center gap-2 border-b-2 text-sm font-semibold transition-colors ${
                  mode === 'join'
                    ? 'border-sky-400 bg-sky-500/5 text-slate-50'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                Join Room
              </button>
            </div>

            {mode === 'create' ? (
              <form onSubmit={handleCreate} className="space-y-6 p-6 sm:p-8">
                <div>
                  <label
                    htmlFor="host-name"
                    className="mb-2 block text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase"
                  >
                    Host Display Name
                  </label>
                  <input
                    id="host-name"
                    type="text"
                    maxLength={28}
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    placeholder="e.g. Rohan"
                    className="min-h-[48px] w-full rounded-lg border border-slate-700/90 bg-[#060B15] px-4 text-sm text-slate-50 placeholder-slate-500 transition-colors focus:border-sky-400 focus:outline-none"
                    autoComplete="name"
                  />
                </div>

                <div>
                  <span className="mb-2 block text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase">
                    Cricket Format
                  </span>
                  <div className="grid grid-cols-3 gap-2.5">
                    {CRICKET_FORMATS.map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setFormat(fmt)}
                        className={`min-h-[48px] rounded-lg border text-sm font-semibold transition-all ${
                          format === fmt
                            ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                            : 'border-slate-800 bg-[#060B15] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                        }`}
                      >
                        {FORMAT_LABELS[fmt]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label
                        htmlFor="max-participants"
                        className="text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase"
                      >
                        Managers
                      </label>
                      <span className="font-mono-tabular text-sm font-semibold text-sky-300">
                        {maxParticipants}
                      </span>
                    </div>
                    <input
                      id="max-participants"
                      type="range"
                      min={2}
                      max={8}
                      step={1}
                      value={maxParticipants}
                      onChange={(e) => setMaxParticipants(Number(e.target.value))}
                      className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-800 accent-sky-400"
                    />
                    <div className="mt-1.5 flex justify-between font-mono-tabular text-[11px] text-slate-500">
                      <span>2</span>
                      <span>5</span>
                      <span>8</span>
                    </div>
                  </div>

                  <div>
                    <span className="mb-2 block text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase">
                      Passes Per Manager
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      {([2, 3] as const).map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setPasses(count)}
                          className={`min-h-[44px] rounded-lg border font-mono-tabular text-sm font-semibold transition-all ${
                            passes === count
                              ? 'border-violet-400/80 bg-violet-500/15 text-violet-200'
                              : 'border-slate-800 bg-[#060B15] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                          }`}
                        >
                          {count} Passes
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {shownError && (
                  <p className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-sm text-rose-200">
                    {shownError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isBusy}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 px-6 text-sm font-bold tracking-wide text-slate-950 uppercase transition-all hover:from-sky-400 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isBusy ? 'Creating room...' : 'Create Draft Room'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleJoin} className="space-y-6 p-6 sm:p-8">
                <div>
                  <label
                    htmlFor="join-code"
                    className="mb-2 block text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase"
                  >
                    Room Code
                  </label>
                  <input
                    id="join-code"
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) =>
                      setJoinCode(e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase())
                    }
                    placeholder="ABC123"
                    className="font-mono-tabular min-h-[54px] w-full rounded-lg border border-slate-700/90 bg-[#060B15] px-4 text-center text-2xl font-semibold tracking-[0.3em] text-sky-300 uppercase placeholder-slate-600 transition-colors focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="join-name"
                    className="mb-2 block text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase"
                  >
                    Your Display Name
                  </label>
                  <input
                    id="join-name"
                    type="text"
                    maxLength={28}
                    value={joinName}
                    onChange={(e) => setJoinName(e.target.value)}
                    placeholder="e.g. Meera"
                    className="min-h-[48px] w-full rounded-lg border border-slate-700/90 bg-[#060B15] px-4 text-sm text-slate-50 placeholder-slate-500 transition-colors focus:border-sky-400 focus:outline-none"
                    autoComplete="name"
                  />
                </div>

                {shownError && (
                  <p className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-sm text-rose-200">
                    {shownError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isBusy}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 px-6 text-sm font-bold tracking-wide text-slate-950 uppercase transition-all hover:from-sky-400 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isBusy ? 'Connecting...' : 'Enter Draft Room'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
