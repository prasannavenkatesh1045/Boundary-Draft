import { AlertCircle, ShieldAlert, SkipForward } from 'lucide-react';
import { formatCareerSpan, getInitials } from '../shared/players.ts';
import type { DraftPlayerCard } from '../shared/types.ts';

interface PlayerCardProps {
  player: DraftPlayerCard;
  isMyTurn: boolean;
  isPaused: boolean;
  passesRemaining: number;
  onRequestPass: () => void;
}

export function PlayerCard({
  player,
  isMyTurn,
  isPaused,
  passesRemaining,
  onRequestPass,
}: PlayerCardProps) {
  const canPass = isMyTurn && !isPaused && passesRemaining > 0;
  const initials = getInitials(player.name);
  const careerSpan = formatCareerSpan(
    player.international_debut_year,
    player.retirement_year,
    player.career_status
  );

  return (
    <article
      key={player.player_id}
      className="animate-card-reveal relative overflow-hidden rounded-2xl border border-slate-700/80 bg-gradient-to-br from-[#0D172B] via-[#09101E] to-[#0E1326] shadow-[0_24px_60px_-28px_rgba(56,189,248,0.35)]"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-sky-400 to-violet-400"
        aria-hidden="true"
      />

      <div className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-xl border border-sky-400/25 bg-gradient-to-br from-slate-800/80 to-slate-950 text-center sm:h-28 sm:w-28">
            <span className="font-display text-4xl font-bold tracking-wider text-sky-300 sm:text-5xl">
              {initials}
            </span>
            <span className="font-mono-tabular mt-0.5 text-[10px] tracking-[0.18em] text-slate-400 uppercase">
              {player.player_id}
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold tracking-[0.18em] text-sky-400 uppercase">
                  {player.country}
                  {player.generation ? ` · ${player.generation}` : ''}
                </p>
                <h2 className="font-display mt-0.5 text-3xl font-extrabold leading-none tracking-tight text-slate-50 uppercase sm:text-4xl">
                  {player.name}
                </h2>
              </div>

              <div className="text-right text-xs text-slate-400">
                <div className="font-mono-tabular text-slate-200">{careerSpan}</div>
                {player.career_status && (
                  <div className="capitalize text-slate-400">
                    {player.career_status} (provisional)
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-1.5 border-y border-slate-800/80 py-2.5 text-xs text-slate-300 sm:text-sm">
              <div>
                <span className="text-slate-500">Bat: </span>
                <span className="font-medium text-slate-100">
                  {player.batting_style ?? 'Data unavailable'}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Bowl: </span>
                <span className="font-medium text-slate-100">
                  {player.bowling_style ?? 'Data unavailable'}
                </span>
              </div>
              {player.is_wicketkeeper && (
                <div className="font-medium text-sky-300">Wicketkeeper listed</div>
              )}
            </div>

            <div className="space-y-1.5 text-xs">
              <div>
                <span className="text-slate-500">Primary role listed: </span>
                <span className="font-semibold text-slate-100">
                  {player.primary_role ?? 'Data unavailable'}
                </span>
              </div>
              {player.secondary_roles.length > 0 && (
                <div>
                  <span className="text-slate-500">Secondary roles: </span>
                  <span className="text-slate-300">
                    {player.secondary_roles.join(' · ')}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-3 border-t border-slate-800/80 pt-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
              Role Audit Notes (Blind Draft)
            </div>
            <div className="space-y-1 text-xs">
              {player.role_tags.slice(0, 5).map((tag) => (
                <div
                  key={`${tag.role}_${tag.verification}`}
                  className="flex items-center justify-between gap-2 text-slate-300"
                >
                  <span className="truncate">{tag.role}</span>
                  <span
                    className={`shrink-0 font-mono text-[11px] ${
                      tag.verification === 'computed'
                        ? 'text-sky-300'
                        : tag.verification === 'provisional'
                          ? 'text-amber-300'
                          : tag.verification === 'disputed'
                            ? 'text-rose-300'
                            : 'text-slate-500'
                    }`}
                  >
                    {tag.verification}
                  </span>
                </div>
              ))}
              {player.role_tags.length > 5 && (
                <div className="text-[11px] text-slate-500">
                  +{player.role_tags.length - 5} additional listed role tags
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex items-start gap-2 text-slate-400">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                <span>
                  Text card only (no verified photo available). Ratings and statistics stay hidden until the draft completes.
                </span>
              </div>
              <div className="flex items-start gap-2 text-slate-400">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400/80" aria-hidden="true" />
                <span>{player.data_availability_note}.</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-400">
                Your passes left:{' '}
                <span className="font-mono-tabular font-semibold text-violet-300">
                  {passesRemaining}
                </span>
              </div>
              <button
                type="button"
                disabled={!canPass}
                onClick={onRequestPass}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-violet-400/40 bg-violet-500/10 px-4 text-xs font-semibold tracking-wide text-violet-200 uppercase transition-colors hover:border-violet-300 hover:bg-violet-500/20 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-900/40 disabled:text-slate-600"
              >
                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                {passesRemaining > 0 ? 'Pass Player' : 'No Passes Left'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
