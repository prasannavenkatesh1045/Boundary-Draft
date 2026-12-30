import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Trophy,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import {
  FORMAT_LABELS,
  type DraftAIAnalysis,
  type RoomPublicState,
  type SlotComparison,
} from '../shared/types.ts';
import { STAT_STATUS_META, formatStatOrUnavailable } from '../shared/players.ts';

interface ResultsViewProps {
  room: RoomPublicState;
  onStartNewRoom: () => void;
}

function StatusTag({ status }: { status: 'scored' | 'provisional' | 'disputed' | 'unsupported' | 'unavailable' }) {
  const styles =
    status === 'scored'
      ? 'text-emerald-300'
      : status === 'provisional'
        ? 'text-amber-300'
        : status === 'disputed'
          ? 'text-rose-300'
          : 'text-slate-400';

  const label =
    status === 'scored'
      ? 'Verified'
      : status === 'provisional'
        ? 'Provisional'
        : status === 'disputed'
          ? 'Disputed'
          : status === 'unsupported'
            ? 'Unsupported'
            : 'Unavailable';

  return (
    <span className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${styles}`}>
      {label}
    </span>
  );
}

export function ResultsView({ room, onStartNewRoom }: ResultsViewProps) {
  const scoring = room.scoring;
  const [expandedSlot, setExpandedSlot] = useState<string | null>(
    scoring?.slotComparisons[0]?.slot ?? null
  );
  const [activeTab, setActiveTab] = useState<'slots' | 'analysis' | 'squads'>('slots');
  const [aiAnalysis, setAiAnalysis] = useState<DraftAIAnalysis | null>(room.aiAnalysis);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [selectedSquadId, setSelectedSquadId] = useState<string>(
    scoring?.standings[0]?.participantId ?? room.participants[0]?.id ?? ''
  );

  if (!scoring) {
    return (
      <main className="mx-auto max-w-4xl flex-1 px-4 py-12 text-center text-slate-300">
        Computing final slot-by-slot comparison...
      </main>
    );
  }

  const effectiveAnalysis = aiAnalysis ?? room.aiAnalysis;

  const requestAIAnalysis = async (force = false) => {
    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await fetch(`/api/rooms/${room.code}/analysis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force }),
      });
      const data = (await resp.json()) as { analysis?: DraftAIAnalysis; error?: string };
      if (!resp.ok || !data.analysis) {
        throw new Error(data.error ?? 'Failed to generate AI squad analysis.');
      }
      setAiAnalysis(data.analysis);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate AI analysis.');
    } finally {
      setAiLoading(false);
    }
  };

  const formatStatsForPlayer = (entry: SlotComparison['entries'][number]) => {
    const stats = entry.player?.stats[scoring.format];
    if (!stats) return null;
    return {
      matches: stats.batting?.matches ?? stats.bowling?.matches,
      runs: stats.batting?.runs,
      batAvg: stats.batting?.batting_average,
      sr: stats.batting?.strike_rate,
      hundreds: stats.batting?.hundreds,
      fifties: stats.batting?.fifties,
      hs: stats.batting?.highest_score,
      wkts: stats.bowling?.wickets,
      bowlAvg: stats.bowling?.bowling_average,
      econ: stats.bowling?.economy_rate,
      bbf: stats.bowling?.best_bowling_figures,
      catches: stats.fielding?.catches,
      stumpings: stats.fielding?.stumpings,
    };
  };

  return (
    <main className="mx-auto w-full max-w-[1380px] flex-1 space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <section className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-gradient-to-br from-[#0C1730] via-[#09101E] to-[#111229] p-6 sm:p-8">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sky-400 via-blue-500 to-violet-400"
          aria-hidden="true"
        />
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.18em] text-sky-400 uppercase">
              Final Post-Draft Comparison · {FORMAT_LABELS[scoring.format]} · Room {room.code}
            </p>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-slate-50 uppercase sm:text-5xl">
              {scoring.headline}
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              {scoring.completedNaturally
                ? 'All 20-slot squads completed.'
                : 'Ended early — evaluated strictly from drafted slots.'}{' '}
              {scoring.scoreDifference !== null && scoring.verdict === 'clear_winner'
                ? `Winning margin: ${scoring.scoreDifference} statistical points across comparable slots.`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveTab('analysis');
                if (!effectiveAnalysis && !aiLoading) {
                  void requestAIAnalysis(false);
                }
              }}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-gradient-to-r from-violet-500 to-sky-500 px-5 text-xs font-bold tracking-wide text-slate-950 uppercase transition-opacity hover:opacity-90"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {effectiveAnalysis ? 'View AI Breakdown' : 'Generate AI Analysis'}
            </button>
            <button
              type="button"
              onClick={onStartNewRoom}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-slate-700 bg-[#060B15] px-4 text-xs font-semibold text-slate-200 hover:border-sky-400/60"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              New Draft
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {scoring.standings.map((s) => {
            const isWinner = scoring.winnerIds.includes(s.participantId);
            return (
              <div
                key={s.participantId}
                className={`rounded-xl border p-4 ${
                  isWinner
                    ? 'border-sky-400/60 bg-sky-950/25'
                    : 'border-slate-800 bg-[#060B15]/90'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-xs font-semibold text-slate-400">
                    Rank #{s.rank}
                  </span>
                  {isWinner && <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />}
                </div>
                <div className="mt-1 truncate font-display text-2xl font-bold text-slate-50 uppercase">
                  {s.participantName}
                </div>
                <div className="font-mono-tabular mt-2 text-3xl font-bold text-sky-300">
                  {s.totalPoints.toFixed(1)}
                  <span className="ml-1 text-xs font-normal text-slate-400">pts</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
                  <span>Wins {s.slotWins}</span>
                  <span>Draws {s.draws}</span>
                  <span>Unavail {s.unavailableEntries}</span>
                  <span>Unsupp {s.unsupportedSlots}</span>
                </div>
                {s.gapFromLeader > 0 && (
                  <div className="font-mono-tabular mt-1 text-[11px] text-slate-500">
                    −{s.gapFromLeader.toFixed(1)} behind leader
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-800/80 pt-4 text-xs text-slate-400">
          <span>
            Reference verified: <strong className="font-mono-tabular text-emerald-300">{scoring.auditSummary.verifiedCount}</strong>
          </span>
          <span>
            Computed unverified: <strong className="font-mono-tabular text-amber-300">{scoring.auditSummary.unverifiedCount}</strong>
          </span>
          <span>
            Known short: <strong className="font-mono-tabular text-rose-300">{scoring.auditSummary.knownShortCount}</strong>
          </span>
          <span>
            Withheld / No data: <strong className="font-mono-tabular text-slate-200">{scoring.auditSummary.withheldOrNoDataCount}</strong>
          </span>
          <span>
            Unsupported slots: <strong className="font-mono-tabular text-slate-200">{scoring.auditSummary.unsupportedSlotsCount}</strong>
          </span>
        </div>
      </section>

      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('slots')}
          className={`min-h-[42px] rounded-lg border px-4 text-xs font-semibold uppercase tracking-wide transition-colors ${
            activeTab === 'slots'
              ? 'border-sky-400 bg-sky-500/15 text-sky-100'
              : 'border-slate-800 bg-[#0A1120] text-slate-400 hover:text-slate-200'
          }`}
        >
          Slot-by-Slot Comparison (20)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('analysis')}
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-4 text-xs font-semibold uppercase tracking-wide transition-colors ${
            activeTab === 'analysis'
              ? 'border-violet-400 bg-violet-500/15 text-violet-100'
              : 'border-slate-800 bg-[#0A1120] text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          AI Squad Analysis
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('squads')}
          className={`min-h-[42px] rounded-lg border px-4 text-xs font-semibold uppercase tracking-wide transition-colors ${
            activeTab === 'squads'
              ? 'border-sky-400 bg-sky-500/15 text-sky-100'
              : 'border-slate-800 bg-[#0A1120] text-slate-400 hover:text-slate-200'
          }`}
        >
          Full Career Stat Sheets
        </button>
      </div>

      {activeTab === 'slots' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#0A1120] p-4 text-xs leading-relaxed text-slate-400">
            <div className="font-semibold text-slate-200 uppercase tracking-wider">
              Scoring Methodology
            </div>
            <ul className="mt-2 space-y-1">
              {scoring.methodologyNotes.map((n) => (
                <li key={n}>• {n}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            {scoring.slotComparisons.map((cmp) => {
              const isOpen = expandedSlot === cmp.slot;
              const winnersText =
                cmp.outcome === 'unsupported'
                  ? 'Unsupported / No comparison'
                  : cmp.outcome === 'draw'
                    ? `Draw (${cmp.winnerParticipantIds.map((id) => cmp.entries.find((e) => e.participantId === id)?.participantName).join(', ')})`
                    : `Winner: ${cmp.entries.find((e) => e.participantId === cmp.winnerParticipantIds[0])?.participantName ?? '–'}`;

              return (
                <div
                  key={cmp.slot}
                  className="overflow-hidden rounded-xl border border-slate-800 bg-[#0A1120]"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedSlot(isOpen ? null : cmp.slot)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-900/50"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-display text-xl font-bold tracking-wide text-slate-50 uppercase">
                          {cmp.slot}
                        </span>
                        <span
                          className={`font-mono text-[11px] uppercase ${
                            cmp.outcome === 'win'
                              ? 'text-emerald-300'
                              : cmp.outcome === 'draw'
                                ? 'text-sky-300'
                                : 'text-amber-300'
                          }`}
                        >
                          {winnersText}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">{cmp.methodTitle}</p>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="space-y-4 border-t border-slate-800 bg-[#070C17] px-5 py-4">
                      <div className="text-xs leading-relaxed text-slate-400">
                        <p>
                          <strong className="text-slate-200">How scored:</strong>{' '}
                          {cmp.formulaDescription}
                        </p>
                        {cmp.caveat && (
                          <p className="mt-1.5 flex items-start gap-1.5 text-amber-200/90">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{cmp.caveat}</span>
                          </p>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {cmp.entries.map((entry) => {
                          const isWinner = cmp.winnerParticipantIds.includes(entry.participantId);
                          return (
                            <div
                              key={entry.participantId}
                              className={`rounded-lg border p-4 ${
                                isWinner && cmp.outcome === 'win'
                                  ? 'border-emerald-500/45 bg-emerald-950/15'
                                  : 'border-slate-800 bg-[#0B1222]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-[11px] font-medium text-slate-400">
                                    {entry.participantName}
                                  </div>
                                  <div className="text-sm font-semibold text-slate-50">
                                    {entry.player?.name ?? 'Empty slot'}
                                  </div>
                                  {entry.player && (
                                    <div className="text-[11px] text-slate-400">
                                      {entry.player.country}
                                    </div>
                                  )}
                                </div>
                                <div className="text-right">
                                  <div className="font-mono-tabular text-xl font-bold text-sky-300">
                                    {entry.score !== null ? entry.score.toFixed(1) : '–'}
                                  </div>
                                  <StatusTag status={entry.status} />
                                </div>
                              </div>

                              <div className="mt-2.5 text-xs text-slate-300">
                                {entry.summaryMetric}
                              </div>

                              {entry.components.length > 0 && (
                                <div className="mt-3 space-y-1 border-t border-slate-800/80 pt-2.5 text-[11px]">
                                  {entry.components.map((part) => (
                                    <div
                                      key={part.label}
                                      className="flex items-center justify-between gap-2 text-slate-400"
                                    >
                                      <span>
                                        {part.label} ({part.value})
                                      </span>
                                      <span className="font-mono-tabular text-slate-200">
                                        {part.points.toFixed(1)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {entry.notes.length > 0 && (
                                <div className="mt-2.5 space-y-1 border-t border-slate-800/60 pt-2 text-[11px] text-slate-400">
                                  {entry.notes.map((note, idx) => (
                                    <p key={idx}>• {note}</p>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'analysis' && (
        <section className="space-y-5">
          {!effectiveAnalysis && (
            <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-8 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-violet-400" aria-hidden="true" />
              <h2 className="font-display mt-3 text-3xl font-bold text-slate-50 uppercase">
                AI Squad Analysis
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
                Generate a structured analyst breakdown explaining batting depth, opening pairs, middle-order stability, finishing, bowling balance, pace/spin mix, all-rounders, fielding, leadership, strengths, weaknesses, and {FORMAT_LABELS[scoring.format]} suitability. It explains the deterministic scores without overriding winners or inventing stats.
              </p>
              {aiError && (
                <p className="mx-auto mt-4 max-w-lg rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
                  {aiError}
                </p>
              )}
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void requestAIAnalysis(false)}
                className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-gradient-to-r from-violet-500 to-sky-500 px-6 text-sm font-bold text-slate-950 uppercase hover:opacity-90 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {aiLoading ? 'Analyzing audited squads...' : 'Generate Analysis'}
              </button>
            </div>
          )}

          {effectiveAnalysis && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-violet-500/30 bg-[#0C1226] p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold tracking-[0.16em] text-violet-300 uppercase">
                      Post-Draft Analyst Review · Grounded in Scoring Engine
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-slate-200">
                      {effectiveAnalysis.executiveSummary}
                    </p>
                    <p className="mt-3 text-xs text-amber-200/85">
                      {effectiveAnalysis.dataReliabilityDisclaimer}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void requestAIAnalysis(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 px-3 text-xs font-medium text-slate-300 hover:border-violet-400/50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${aiLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                    Regenerate
                  </button>
                </div>
                {aiError && (
                  <p className="mt-3 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
                    {aiError}
                  </p>
                )}
              </div>

              <div className="grid gap-5">
                {effectiveAnalysis.squads.map((sq) => (
                  <article
                    key={sq.participantId}
                    className="rounded-2xl border border-slate-800 bg-[#0A1120] p-6"
                  >
                    <h3 className="font-display border-b border-slate-800 pb-3 text-3xl font-bold tracking-wide text-slate-50 uppercase">
                      {sq.participantName}
                    </h3>

                    <div className="mt-4 grid gap-4 text-sm md:grid-cols-2 lg:grid-cols-3">
                      {[
                        ['Batting Strength', sq.battingStrength],
                        ['Opening Combination', sq.openingCombination],
                        ['Middle-Order Stability', sq.middleOrderStability],
                        ['Finishing Ability', sq.finishingAbility],
                        ['Bowling Balance', sq.bowlingBalance],
                        ['Pace & Spin Combination', sq.paceAndSpinCombination],
                        ['All-Rounder Contribution', sq.allRounderContribution],
                        ['Fielding Strength', sq.fieldingStrength],
                        ['Leadership Combination', sq.leadershipCombination],
                        ['Overall Squad Balance', sq.overallSquadBalance],
                        [`${FORMAT_LABELS[scoring.format]} Suitability`, sq.formatSuitability],
                      ].map(([label, text]) => (
                        <div key={label} className="rounded-lg border border-slate-800/80 bg-[#060B15] p-3.5">
                          <div className="text-[11px] font-semibold tracking-[0.14em] text-sky-400 uppercase">
                            {label}
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{text}</p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 grid gap-4 border-t border-slate-800 pt-4 sm:grid-cols-2">
                      <div>
                        <div className="text-xs font-semibold tracking-[0.14em] text-emerald-400 uppercase">
                          Major Strengths
                        </div>
                        <ul className="mt-2 space-y-1 text-xs text-slate-300">
                          {sq.majorStrengths.map((item, idx) => (
                            <li key={idx}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="text-xs font-semibold tracking-[0.14em] text-rose-400 uppercase">
                          Major Weaknesses
                        </div>
                        <ul className="mt-2 space-y-1 text-xs text-slate-300">
                          {sq.majorWeaknesses.map((item, idx) => (
                            <li key={idx}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'squads' && (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {room.participants.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedSquadId(p.id)}
                className={`min-h-[40px] rounded-lg border px-3.5 text-xs font-semibold ${
                  selectedSquadId === p.id
                    ? 'border-sky-400 bg-sky-500/15 text-sky-100'
                    : 'border-slate-800 bg-[#0A1120] text-slate-400 hover:text-slate-200'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0A1120]">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#070C17] text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Slot</th>
                  <th className="px-4 py-3 font-medium">Player</th>
                  <th className="px-4 py-3 font-medium text-right">Mat</th>
                  <th className="px-4 py-3 font-medium text-right">Runs</th>
                  <th className="px-4 py-3 font-medium text-right">Bat Avg</th>
                  <th className="px-4 py-3 font-medium text-right">SR</th>
                  <th className="px-4 py-3 font-medium text-right">Wkts</th>
                  <th className="px-4 py-3 font-medium text-right">Econ</th>
                  <th className="px-4 py-3 font-medium text-right">Ct/St</th>
                  <th className="px-4 py-3 font-medium">Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {scoring.slotComparisons.map((cmp) => {
                  const entry = cmp.entries.find((e) => e.participantId === selectedSquadId);
                  if (!entry) return null;
                  const s = formatStatsForPlayer(entry);
                  const meta = entry.statVerification
                    ? STAT_STATUS_META[entry.statVerification]
                    : null;

                  return (
                    <tr key={cmp.slot} className="text-slate-200 hover:bg-slate-900/40">
                      <td className="px-4 py-3 text-slate-400">{cmp.slot}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-50">
                          {entry.player?.name ?? 'Empty slot'}
                        </div>
                        {entry.player && (
                          <div className="text-[11px] text-slate-400">{entry.player.country}</div>
                        )}
                      </td>
                      {s ? (
                        <>
                          <td className="px-4 py-3 text-right font-mono-tabular">
                            {formatStatOrUnavailable(s.matches)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-tabular">
                            {formatStatOrUnavailable(s.runs)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-tabular">
                            {formatStatOrUnavailable(s.batAvg, 2)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-tabular">
                            {formatStatOrUnavailable(s.sr, 1)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-tabular">
                            {formatStatOrUnavailable(s.wkts)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-tabular">
                            {formatStatOrUnavailable(s.econ, 2)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-tabular">
                            {s.catches ?? '–'}/{s.stumpings ?? '–'}
                          </td>
                        </>
                      ) : (
                        <td colSpan={7} className="px-4 py-3 text-slate-500">
                          Data unavailable in {FORMAT_LABELS[scoring.format]}
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <span
                          className={`text-[11px] font-medium ${
                            meta?.tone === 'emerald'
                              ? 'text-emerald-300'
                              : meta?.tone === 'amber'
                                ? 'text-amber-300'
                                : meta?.tone === 'rose'
                                  ? 'text-rose-300'
                                  : 'text-slate-400'
                          }`}
                        >
                          {meta?.shortLabel ?? 'Data unavailable'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
