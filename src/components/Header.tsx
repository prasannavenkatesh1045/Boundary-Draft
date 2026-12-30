import { Check, Copy, Database, LogOut, ShieldCheck, BookOpen } from 'lucide-react';
import { useState } from 'react';
import { FORMAT_LABELS, type RoomPublicState } from '../shared/types.ts';
import type { ConnectionState } from '../hooks/useRoomSocket.ts';

interface HeaderProps {
  room: RoomPublicState | null;
  connectionState: ConnectionState;
  onOpenRules: () => void;
  onOpenAudit: () => void;
  onLeaveRoom: () => void;
  onGoHome: () => void;
}

export function Header({
  room,
  connectionState,
  onOpenRules,
  onOpenAudit,
  onLeaveRoom,
  onGoHome,
}: HeaderProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?room=${room.code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const statusText =
    connectionState === 'connected'
      ? 'Live'
      : connectionState === 'reconnecting'
        ? 'Reconnecting'
        : connectionState === 'connecting'
          ? 'Connecting'
          : 'Offline';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#050811]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <button
          type="button"
          onClick={onGoHome}
          className="group flex min-h-[40px] items-center gap-3 text-left transition-opacity hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/10 text-sky-400">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="font-display block text-xl font-bold tracking-wide text-slate-50 uppercase sm:text-2xl">
              Boundary Draft
            </span>
            <span className="hidden text-[11px] font-medium tracking-[0.14em] text-slate-400 uppercase sm:block">
              International Cricket Room
            </span>
          </span>
        </button>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          <button
            type="button"
            onClick={onOpenRules}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-slate-50"
          >
            <BookOpen className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Draft Rules
          </button>
          <button
            type="button"
            onClick={onOpenAudit}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-slate-50"
          >
            <Database className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Data Audit
          </button>
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAudit}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-700/80 px-2.5 text-slate-300 hover:bg-slate-800/70 md:hidden"
            aria-label="Open data audit"
          >
            <Database className="h-4 w-4" aria-hidden="true" />
          </button>

          {room ? (
            <>
              <button
                type="button"
                onClick={handleCopyCode}
                title="Copy shareable room link"
                className="inline-flex min-h-[40px] items-center gap-2.5 rounded-lg border border-slate-700/90 bg-[#0D1526] px-3 text-sm text-slate-100 transition-colors hover:border-sky-400/60"
              >
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 uppercase">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      connectionState === 'connected'
                        ? 'bg-emerald-400'
                        : connectionState === 'reconnecting' || connectionState === 'connecting'
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                    }`}
                  />
                  <span className="hidden sm:inline">{statusText}</span>
                </span>
                <span className="h-4 w-px bg-slate-700/80" />
                <span className="font-mono-tabular text-xs font-semibold tracking-[0.12em] text-sky-300 sm:text-sm">
                  {room.code}
                </span>
                <span className="hidden text-xs text-slate-400 lg:inline">
                  {FORMAT_LABELS[room.format]}
                </span>
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={onLeaveRoom}
                title="Leave room"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-800 px-2.5 text-xs font-medium text-slate-400 transition-colors hover:border-rose-500/40 hover:bg-rose-950/30 hover:text-rose-200 sm:px-3"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Leave</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-700/80 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/50 md:hidden"
            >
              Rules
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
