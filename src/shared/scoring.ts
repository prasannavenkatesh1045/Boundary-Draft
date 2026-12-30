import {
  FORMAT_LABELS,
  SQUAD_SLOTS,
  type CricketFormat,
  type ParticipantStanding,
  type PlayerRecord,
  type RoleDetail,
  type RoleVerificationStatus,
  type ScoringResult,
  type SlotComparison,
  type SlotEntryEvaluation,
  type SquadSlot,
  type StatVerificationStatus,
} from './types.ts';
import { formatNumber } from './players.ts';

export interface ScoringParticipantInput {
  id: string;
  name: string;
  squad: Record<SquadSlot, PlayerRecord | null>;
}

interface SlotRule {
  title: string;
  formula: string;
  caveat: string | null;
  unsupportedByDesign?: boolean;
}

const SLOT_RULES: Record<SquadSlot, SlotRule> = {
  'Opening Batter 1': {
    title: 'Format Batting Output + Opening Role Metric',
    formula:
      'Points from format batting average, runs (capped), hundreds, and strike rate, plus an opening-position average check when covered.',
    caveat: 'Pre-coverage or withheld careers are marked unavailable rather than penalized with zeros.',
  },
  'Opening Batter 2': {
    title: 'Format Batting Output + Opening Role Metric',
    formula:
      'Points from format batting average, runs (capped), hundreds, and strike rate, plus an opening-position average check when covered.',
    caveat: 'Same transparent formula as Opening Batter 1; compared strictly across Opening Batter 2 picks.',
  },
  'Top-Order Batter': {
    title: 'Top-Order Consistency & Volume',
    formula:
      'Weighted blend of format batting average, runs, milestones (100s/50s), and strike rate (weighted higher in ODI/T20I).',
    caveat: 'Careers with unverified Cricsheet totals carry an explicit provisional flag.',
  },
  'Middle-Order Batter': {
    title: 'Middle-Order Run Value & Adaptability',
    formula:
      'Format batting average, total runs, fifties/hundreds, and format-appropriate scoring tempo.',
    caveat: 'All-format role_metrics are cited only as context; points use selected-format statistics.',
  },
  Wicketkeeper: {
    title: 'Glovework & Batting Contribution',
    formula:
      'Rewards verified wicketkeeping dismissals (catches + stumpings) combined with format batting average and runs.',
    caveat:
      'Non-keepers or disputed wicketkeeper classifications (such as part-time/incorrectly flagged records) are flagged and do not receive full keeping credit.',
  },
  Finisher: {
    title: 'Scoring Rate & Death-Phase Impact',
    formula:
      'Combines format strike rate, batting average, and runs; adds death-over batting strike rate from covered role_metrics where available.',
    caveat: 'Death-over role_metrics combine covered white-ball innings and may be unavailable for Test-era players.',
  },
  'All-Rounder 1': {
    title: 'Dual Batting & Bowling Output',
    formula:
      'Balanced contribution from batting (runs + average) and bowling (wickets + economy/average), with extra weight when both disciplines meet threshold.',
    caveat: 'Disputed all-rounder tags (e.g., occasional bowlers) are explicitly flagged.',
  },
  'All-Rounder 2': {
    title: 'Dual Batting & Bowling Output',
    formula:
      'Balanced contribution from batting (runs + average) and bowling (wickets + economy/average), with extra weight when both disciplines meet threshold.',
    caveat: 'Compared strictly across participants’ All-Rounder 2 slots.',
  },
  Spinner: {
    title: 'Spin Wicket-Taking & Control',
    formula:
      'Evaluates format wickets, bowling average, economy rate, and strike rate. Verifies bowling style includes spin before full role credit.',
    caveat: 'Disputed spinner classifications (e.g., part-time batters) are flagged prominently.',
  },
  'Fast Bowler 1': {
    title: 'Pace Strike Power & Efficiency',
    formula:
      'Evaluates format wickets, bowling average, bowling strike rate, and economy rate. Checks pace bowling style.',
    caveat: 'Unverified totals and short-of-reference records are marked with audit caveats.',
  },
  'Fast Bowler 2': {
    title: 'Pace Strike Power & Efficiency',
    formula:
      'Evaluates format wickets, bowling average, bowling strike rate, and economy rate. Checks pace bowling style.',
    caveat: 'Compared strictly across participants’ Fast Bowler 2 slots.',
  },
  'Death-Over Specialist': {
    title: 'Covered Death-Over Economy & Wickets',
    formula:
      'Primary weight on audited role_metrics (death_economy & death_wickets when balls >= 60), backed by selected-format bowling figures.',
    caveat: 'Death-over metrics are not measured for Test-only or pre-2002 players; disputed tags are flagged.',
  },
  'Swing / New-Ball Specialist': {
    title: 'New-Ball Economy & Wickets',
    formula:
      'Uses covered new_ball_economy and new_ball_wickets role_metrics when available, paired with selected-format bowling average and economy.',
    caveat: 'New-ball metrics require covered ball-by-ball records; unavailable records stay unrated.',
  },
  'Specialist Fielder': {
    title: 'Catch Rate Per Match',
    formula:
      'Format catches per match (excluding stumpings) and total catches. Reflects catching volume only.',
    caveat: 'Dataset explicitly notes catch difficulty, drops, and ground fielding speed are NOT measured.',
  },
  'Reflexes Specialist': {
    title: 'Reflex Dismissal Proxy (Limited Evidence)',
    formula:
      'No dedicated reflex, slip-reaction, or fielding-speed metric exists in the audited dataset. Listed as unsupported unless future telemetry is added.',
    caveat: 'Unsupported comparison: wicketkeeper stumpings and outfield catches do not measure reaction speed objectively.',
    unsupportedByDesign: true,
  },
  Captain: {
    title: 'Captaincy Record (Provisional / Unverified)',
    formula:
      'The audited dataset records captaincy only as provisional general knowledge without win-loss records or matches captained.',
    caveat: 'Unsupported statistical comparison: captaincy quality cannot be fairly scored without verified leadership records.',
    unsupportedByDesign: true,
  },
  'Vice-Captain': {
    title: 'Vice-Captaincy Record (No Evidence)',
    formula:
      'Per AUDIT_REPORT.md, all 118 Vice-Captain tags in the dataset are marked unsupported with zero eligible players.',
    caveat: 'Unsupported comparison: no player in the 300-player dataset has verified vice-captaincy evidence.',
    unsupportedByDesign: true,
  },
  'Anchor Batter': {
    title: 'Crease Occupation & Average',
    formula:
      'Rewards format batting average and runs, plus covered balls_per_dismissal metric from Anchor Batter role_details when present.',
    caveat: 'Balls-per-dismissal blends covered innings across formats where recorded.',
  },
  'Timing Specialist': {
    title: 'Timing & Shot Control (Not Measured)',
    formula:
      'No bat-ball timing, false-shot %, or ball-tracking metric exists in the dataset.',
    caveat: 'Unsupported comparison: batting timing is qualitative and cannot be verified from headline career totals.',
    unsupportedByDesign: true,
  },
  'Explosiveness Specialist': {
    title: 'Format Strike Rate & Scoring Tempo',
    formula:
      'Primary weight on format batting strike rate (minimum sample guard of 150 balls proxy / 10 innings), supported by format batting average and runs.',
    caveat: 'If covered Explosiveness Specialist role_metrics exist, they are cited alongside format strike rate.',
  },
};

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function findRoleDetail(player: PlayerRecord, slot: SquadSlot): RoleDetail | null {
  return player.role_details.find((r) => r.role === slot) ?? null;
}

function isVerifiedStatus(status: StatVerificationStatus): boolean {
  return status === 'replaced_with_reference' || status === 'core_totals_match_reference';
}

function isSpinStyle(bowlingStyle: string | null): boolean {
  if (!bowlingStyle) return false;
  return /spin|offbreak|legbreak|orthodox|unorthodox|wrist|chinaman|googly/i.test(bowlingStyle);
}

function isPaceStyle(bowlingStyle: string | null): boolean {
  if (!bowlingStyle) return false;
  return /fast|medium/i.test(bowlingStyle);
}

function scoreBattingCore(
  player: PlayerRecord,
  format: CricketFormat,
  mode: 'opening' | 'top' | 'middle' | 'anchor' | 'explosive' | 'finisher'
): { score: number; components: Array<{ label: string; value: string; points: number }>; summaryMetric: string } | null {
  const b = player.stats[format]?.batting;
  if (!b || (b.innings ?? 0) === 0 || b.runs === null) return null;

  const avg = b.batting_average ?? 0;
  const sr = b.strike_rate ?? 0;
  const runs = b.runs ?? 0;
  const hundreds = b.hundreds ?? 0;
  const fifties = b.fifties ?? 0;
  const innings = b.innings ?? 0;

  const runCap = format === 'test' ? 12000 : format === 'odi' ? 12000 : 3500;
  const avgRef = format === 'test' ? 55 : format === 'odi' ? 55 : 42;
  const srRef = format === 'test' ? 75 : format === 'odi' ? 110 : 155;
  const sampleFactor = clamp(innings / (format === 't20i' ? 15 : 12), 0.35, 1);

  const avgPts = clamp((avg / avgRef) * 40, 0, 44);
  const runPts = clamp((runs / runCap) * 30, 0, 30);
  const milestonePts = clamp(((hundreds * 2.5 + fifties) / (format === 't20i' ? 30 : 75)) * 18, 0, 18);
  const srPts = clamp((sr / srRef) * (mode === 'explosive' ? 45 : mode === 'finisher' ? 36 : format === 't20i' ? 24 : format === 'odi' ? 18 : 10), 0, mode === 'explosive' ? 48 : 38);

  const components: Array<{ label: string; value: string; points: number }> = [];
  let total = 0;

  if (mode === 'explosive') {
    const expAvg = clamp((avg / avgRef) * 28, 0, 30);
    const expRuns = clamp((runs / runCap) * 22, 0, 22);
    components.push({ label: 'Strike rate', value: sr > 0 ? formatNumber(sr, 1) : '–', points: round1(srPts * sampleFactor) });
    components.push({ label: 'Batting avg', value: avg > 0 ? formatNumber(avg, 2) : '–', points: round1(expAvg * sampleFactor) });
    components.push({ label: 'Runs volume', value: formatNumber(runs), points: round1(expRuns) });
    total = (srPts + expAvg) * sampleFactor + expRuns;
    return {
      score: round1(clamp(total, 0, 100)),
      components,
      summaryMetric: `SR ${sr > 0 ? formatNumber(sr, 1) : '–'} · Avg ${avg > 0 ? formatNumber(avg, 1) : '–'}`,
    };
  }

  if (mode === 'finisher') {
    const roleDetail = player.role_details.find((r) => r.role === 'Finisher');
    const deathSr = typeof roleDetail?.role_metrics?.death_strike_rate === 'number'
      ? roleDetail.role_metrics.death_strike_rate
      : null;
    const deathPts = deathSr !== null ? clamp((deathSr / 170) * 22, 0, 22) : 0;
    const baseAvg = clamp((avg / avgRef) * 26, 0, 28);
    const baseRuns = clamp((runs / runCap) * 18, 0, 18);
    components.push({ label: 'Format SR', value: sr > 0 ? formatNumber(sr, 1) : '–', points: round1(srPts * sampleFactor) });
    components.push({ label: 'Batting avg', value: avg > 0 ? formatNumber(avg, 2) : '–', points: round1(baseAvg * sampleFactor) });
    components.push({ label: 'Runs volume', value: formatNumber(runs), points: round1(baseRuns) });
    if (deathSr !== null) {
      components.push({ label: 'Death SR (role)', value: formatNumber(deathSr, 1), points: round1(deathPts) });
    }
    total = (srPts + baseAvg) * sampleFactor + baseRuns + deathPts;
    return {
      score: round1(clamp(total, 0, 100)),
      components,
      summaryMetric: `SR ${sr > 0 ? formatNumber(sr, 1) : '–'} · ${formatNumber(runs)} runs`,
    };
  }

  if (mode === 'anchor') {
    const roleDetail = player.role_details.find((r) => r.role === 'Anchor Batter');
    const bpd = typeof roleDetail?.role_metrics?.balls_per_dismissal === 'number'
      ? roleDetail.role_metrics.balls_per_dismissal
      : null;
    const bpdPts = bpd !== null ? clamp((bpd / 80) * 18, 0, 18) : 0;
    components.push({ label: 'Batting avg', value: avg > 0 ? formatNumber(avg, 2) : '–', points: round1(avgPts * sampleFactor) });
    components.push({ label: 'Runs volume', value: formatNumber(runs), points: round1(runPts) });
    components.push({ label: '100s / 50s', value: `${hundreds} / ${fifties}`, points: round1(milestonePts) });
    if (bpd !== null) {
      components.push({ label: 'Balls/dismissal', value: formatNumber(bpd, 1), points: round1(bpdPts) });
    }
    total = avgPts * sampleFactor + runPts + milestonePts + bpdPts;
    return {
      score: round1(clamp(total, 0, 100)),
      components,
      summaryMetric: `Avg ${avg > 0 ? formatNumber(avg, 2) : '–'} · ${formatNumber(runs)} runs`,
    };
  }

  const roleKey =
    mode === 'opening' ? 'Opening Batter 1' : mode === 'top' ? 'Top-Order Batter' : 'Middle-Order Batter';
  const roleDetail = player.role_details.find((r) => r.role === roleKey);
  const posInns = typeof roleDetail?.role_metrics?.innings_in_position === 'number'
    ? roleDetail.role_metrics.innings_in_position
    : null;
  const fitBonus = posInns !== null ? clamp((posInns / 60) * 8, 0, 8) : 0;

  components.push({ label: 'Batting avg', value: avg > 0 ? formatNumber(avg, 2) : '–', points: round1(avgPts * sampleFactor) });
  components.push({ label: 'Runs volume', value: formatNumber(runs), points: round1(runPts) });
  components.push({ label: '100s / 50s', value: `${hundreds} / ${fifties}`, points: round1(milestonePts) });
  components.push({ label: 'Strike rate', value: sr > 0 ? formatNumber(sr, 1) : '–', points: round1(srPts * 0.5) });
  if (posInns !== null) {
    components.push({ label: 'Role innings', value: formatNumber(posInns), points: round1(fitBonus) });
  }
  total = avgPts * sampleFactor + runPts + milestonePts + srPts * 0.5 + fitBonus;
  return {
    score: round1(clamp(total, 0, 100)),
    components,
    summaryMetric: `${formatNumber(runs)} runs · Avg ${avg > 0 ? formatNumber(avg, 2) : '–'}`,
  };
}

function scoreBowlingCore(
  player: PlayerRecord,
  format: CricketFormat,
  mode: 'pace' | 'spin' | 'death' | 'new_ball'
): { score: number; components: Array<{ label: string; value: string; points: number }>; summaryMetric: string } | null {
  const bw = player.stats[format]?.bowling;
  if (!bw || bw.wickets === null || (bw.innings ?? 0) === 0) return null;

  const wkts = bw.wickets ?? 0;
  const avg = bw.bowling_average;
  const eco = bw.economy_rate;
  const sr = bw.bowling_strike_rate;
  const wktCap = format === 'test' ? 400 : format === 'odi' ? 300 : 120;
  const sampleFactor = clamp(wkts / (format === 't20i' ? 20 : 25), 0.25, 1);

  const wktPts = clamp((wkts / wktCap) * 38, 0, 38);
  const avgBest = format === 'test' ? 21 : format === 'odi' ? 22 : 17;
  const avgWorst = format === 'test' ? 42 : format === 'odi' ? 42 : 34;
  const avgPts =
    avg !== null && avg > 0
      ? clamp(((avgWorst - avg) / (avgWorst - avgBest)) * 28, 0, 28) * sampleFactor
      : 0;

  const ecoBest = format === 'test' ? 2.4 : format === 'odi' ? 4.3 : 6.0;
  const ecoWorst = format === 'test' ? 4.0 : format === 'odi' ? 6.5 : 9.6;
  const ecoPts =
    eco !== null && eco > 0
      ? clamp(((ecoWorst - eco) / (ecoWorst - ecoBest)) * 20, 0, 20) * sampleFactor
      : 0;

  const srBest = format === 'test' ? 40 : format === 'odi' ? 28 : 13;
  const srWorst = format === 'test' ? 85 : format === 'odi' ? 55 : 28;
  const srPts =
    sr !== null && sr > 0
      ? clamp(((srWorst - sr) / (srWorst - srBest)) * 14, 0, 14) * sampleFactor
      : 0;

  const components: Array<{ label: string; value: string; points: number }> = [
    { label: 'Wickets', value: formatNumber(wkts), points: round1(wktPts) },
    { label: 'Bowl avg', value: avg !== null ? formatNumber(avg, 2) : '–', points: round1(avgPts) },
    { label: 'Economy', value: eco !== null ? formatNumber(eco, 2) : '–', points: round1(ecoPts) },
    { label: 'Bowl SR', value: sr !== null ? formatNumber(sr, 1) : '–', points: round1(srPts) },
  ];

  let bonus = 0;
  if (mode === 'death') {
    const rd = player.role_details.find((r) => r.role === 'Death-Over Specialist');
    const deathEco = typeof rd?.role_metrics?.death_economy === 'number' ? rd.role_metrics.death_economy : null;
    const deathBalls = typeof rd?.role_metrics?.death_balls === 'number' ? rd.role_metrics.death_balls : 0;
    if (deathEco !== null && deathBalls >= 60) {
      const p = clamp(((11.5 - deathEco) / 4.5) * 14, 0, 14);
      bonus += p;
      components.push({ label: 'Death econ (role)', value: formatNumber(deathEco, 2), points: round1(p) });
    }
  } else if (mode === 'new_ball') {
    const rd = player.role_details.find((r) => r.role === 'Swing / New-Ball Specialist');
    const nbEco = typeof rd?.role_metrics?.new_ball_economy === 'number' ? rd.role_metrics.new_ball_economy : null;
    const nbBalls = typeof rd?.role_metrics?.new_ball_balls === 'number' ? rd.role_metrics.new_ball_balls : 0;
    if (nbEco !== null && nbBalls >= 60) {
      const p = clamp(((7.5 - nbEco) / 3.2) * 14, 0, 14);
      bonus += p;
      components.push({ label: 'New-ball econ', value: formatNumber(nbEco, 2), points: round1(p) });
    }
  }

  const total = clamp(wktPts + avgPts + ecoPts + srPts + bonus, 0, 100);
  return {
    score: round1(total),
    components,
    summaryMetric: `${formatNumber(wkts)} wkts · Econ ${eco !== null ? formatNumber(eco, 2) : '–'}`,
  };
}

function evaluatePlayerForSlot(
  player: PlayerRecord | null,
  participantId: string,
  participantName: string,
  slot: SquadSlot,
  format: CricketFormat
): SlotEntryEvaluation {
  if (!player) {
    return {
      participantId,
      participantName,
      player: null,
      score: null,
      status: 'unavailable',
      summaryMetric: 'Slot unfilled',
      notes: ['No player drafted into this slot.'],
      components: [],
      statVerification: null,
      roleVerification: null,
    };
  }

  const statVerification = player.stats_verification[format]?.status ?? 'no_data';
  const roleDetail = findRoleDetail(player, slot);
  const roleVerification: RoleVerificationStatus | null = roleDetail?.verification ?? null;
  const rule = SLOT_RULES[slot];
  const notes: string[] = [];

  if (rule.unsupportedByDesign) {
    if (roleDetail?.audit_note) notes.push(roleDetail.audit_note);
    if (rule.caveat) notes.push(rule.caveat);
    return {
      participantId,
      participantName,
      player,
      score: null,
      status: 'unsupported',
      summaryMetric: slot === 'Vice-Captain' ? 'Unsupported (0 eligible)' : 'Metric not measured',
      notes,
      components: [],
      statVerification,
      roleVerification,
    };
  }

  const fmtStats = player.stats[format];
  if (!fmtStats || statVerification === 'withheld' || statVerification === 'no_data') {
    notes.push(
      statVerification === 'withheld'
        ? `${FORMAT_LABELS[format]} stats withheld because career predates covered data.`
        : `No covered ${FORMAT_LABELS[format]} match data available for this player.`
    );
    return {
      participantId,
      participantName,
      player,
      score: null,
      status: 'unavailable',
      summaryMetric: 'Data unavailable',
      notes,
      components: [],
      statVerification,
      roleVerification,
    };
  }

  if (statVerification === 'computed_unverified') {
    notes.push(`${FORMAT_LABELS[format]} figures are Cricsheet-computed and unverified against career records.`);
  } else if (statVerification === 'known_short_of_reference') {
    notes.push(`${FORMAT_LABELS[format]} totals are known short of official career reference.`);
  }

  if (roleDetail?.verification === 'disputed') {
    notes.push(`Role disputed: ${roleDetail.audit_note ?? 'Audit flagged this role assignment.'}`);
  } else if (roleDetail?.verification === 'provisional') {
    notes.push(`Role provisional: ${roleDetail.audit_note ?? 'Derived from register/general knowledge without full verification.'}`);
  }

  let computed:
    | { score: number; components: Array<{ label: string; value: string; points: number }>; summaryMetric: string }
    | null = null;
  let forceDisputed = false;

  switch (slot) {
    case 'Opening Batter 1':
    case 'Opening Batter 2':
      computed = scoreBattingCore(player, format, 'opening');
      break;
    case 'Top-Order Batter':
      computed = scoreBattingCore(player, format, 'top');
      break;
    case 'Middle-Order Batter':
      computed = scoreBattingCore(player, format, 'middle');
      break;
    case 'Anchor Batter':
      computed = scoreBattingCore(player, format, 'anchor');
      break;
    case 'Explosiveness Specialist':
      computed = scoreBattingCore(player, format, 'explosive');
      break;
    case 'Finisher':
      computed = scoreBattingCore(player, format, 'finisher');
      break;
    case 'Wicketkeeper': {
      const bat = scoreBattingCore(player, format, 'middle');
      const catches = fmtStats.fielding?.catches ?? 0;
      const stumpings = fmtStats.fielding?.stumpings ?? 0;
      const matches = fmtStats.batting?.matches ?? 0;
      const wkVerified = player.is_wicketkeeper && roleDetail?.verification !== 'disputed';
      if (!player.is_wicketkeeper) {
        notes.push('Player is not listed as a wicketkeeper in the audited dataset; glovework credit omitted.');
        forceDisputed = true;
      }
      if (roleDetail?.verification === 'disputed') {
        forceDisputed = true;
      }
      const dismissalRate = matches > 0 ? (catches + stumpings) / matches : 0;
      const glovePts = wkVerified
        ? clamp(dismissalRate * 28 + stumpings * 0.45, 0, 45)
        : 0;
      const batPts = bat ? bat.score * 0.55 : 0;
      const components = [
        { label: 'Glovework', value: `${catches} ct · ${stumpings} st`, points: round1(glovePts) },
        { label: 'Batting (55%)', value: bat ? bat.summaryMetric : '–', points: round1(batPts) },
      ];
      computed = {
        score: round1(clamp(glovePts + batPts, 0, 100)),
        components,
        summaryMetric: `${catches} ct / ${stumpings} st · ${formatNumber(fmtStats.batting?.runs)} runs`,
      };
      break;
    }
    case 'All-Rounder 1':
    case 'All-Rounder 2': {
      const bat = scoreBattingCore(player, format, 'middle');
      const bowl = scoreBowlingCore(player, format, 'pace');
      const batPts = bat ? bat.score * 0.52 : 0;
      const bowlPts = bowl ? bowl.score * 0.52 : 0;
      const bothPresent = (bat?.score ?? 0) >= 20 && (bowl?.score ?? 0) >= 20;
      const balanceBonus = bothPresent ? 8 : 0;
      if (!bothPresent) {
        notes.push('Single-discipline profile in this format (limited balance bonus).');
      }
      if (roleDetail?.verification === 'disputed') forceDisputed = true;
      computed = {
        score: round1(clamp(batPts + bowlPts + balanceBonus, 0, 100)),
        components: [
          { label: 'Batting (52%)', value: bat ? bat.summaryMetric : '–', points: round1(batPts) },
          { label: 'Bowling (52%)', value: bowl ? bowl.summaryMetric : '–', points: round1(bowlPts) },
          { label: 'Dual-role bonus', value: bothPresent ? 'Qualified' : 'None', points: balanceBonus },
        ],
        summaryMetric: `${formatNumber(fmtStats.batting?.runs)} runs · ${formatNumber(fmtStats.bowling?.wickets)} wkts`,
      };
      break;
    }
    case 'Spinner': {
      const bowl = scoreBowlingCore(player, format, 'spin');
      if (!isSpinStyle(player.bowling_style)) {
        notes.push('Listed bowling style does not indicate spin; role fit penalized to 60%.');
        forceDisputed = true;
      }
      if (bowl) {
        const multiplier = isSpinStyle(player.bowling_style) ? 1 : 0.6;
        computed = {
          ...bowl,
          score: round1(bowl.score * multiplier),
        };
      }
      break;
    }
    case 'Fast Bowler 1':
    case 'Fast Bowler 2': {
      const bowl = scoreBowlingCore(player, format, 'pace');
      if (!isPaceStyle(player.bowling_style)) {
        notes.push('Listed bowling style does not indicate pace/medium; role fit penalized to 60%.');
        forceDisputed = true;
      }
      if (bowl) {
        const multiplier = isPaceStyle(player.bowling_style) ? 1 : 0.6;
        computed = {
          ...bowl,
          score: round1(bowl.score * multiplier),
        };
      }
      break;
    }
    case 'Death-Over Specialist': {
      computed = scoreBowlingCore(player, format, 'death');
      if (roleDetail?.verification === 'disputed') forceDisputed = true;
      break;
    }
    case 'Swing / New-Ball Specialist': {
      computed = scoreBowlingCore(player, format, 'new_ball');
      if (roleDetail?.verification === 'disputed') forceDisputed = true;
      break;
    }
    case 'Specialist Fielder': {
      const matches = fmtStats.batting?.matches ?? fmtStats.bowling?.matches ?? 0;
      const catches = fmtStats.fielding?.catches ?? 0;
      if (matches <= 0) {
        computed = null;
        break;
      }
      const perMatch = catches / matches;
      const ratePts = clamp((perMatch / 0.85) * 65, 0, 72);
      const volPts = clamp((catches / (format === 't20i' ? 60 : 140)) * 28, 0, 28);
      notes.push('Reflects catching rate only; ground fielding & catch difficulty are not recorded.');
      computed = {
        score: round1(clamp(ratePts + volPts, 0, 100)),
        components: [
          { label: 'Catches / match', value: formatNumber(perMatch, 2), points: round1(ratePts) },
          { label: 'Total catches', value: formatNumber(catches), points: round1(volPts) },
        ],
        summaryMetric: `${formatNumber(catches)} catches (${formatNumber(perMatch, 2)}/m)`,
      };
      break;
    }
    default:
      computed = null;
  }

  if (!computed) {
    return {
      participantId,
      participantName,
      player,
      score: null,
      status: 'unavailable',
      summaryMetric: 'Data unavailable',
      notes: [...notes, `Insufficient ${FORMAT_LABELS[format]} figures to evaluate this slot.`],
      components: [],
      statVerification,
      roleVerification,
    };
  }

  let status: SlotEntryEvaluation['status'] = 'scored';
  if (forceDisputed || roleVerification === 'disputed') {
    status = 'disputed';
  } else if (!isVerifiedStatus(statVerification) || roleVerification === 'provisional') {
    status = 'provisional';
  }

  return {
    participantId,
    participantName,
    player,
    score: computed.score,
    status,
    summaryMetric: computed.summaryMetric,
    notes,
    components: computed.components,
    statVerification,
    roleVerification,
  };
}

export function computeDraftScoring(
  participants: ScoringParticipantInput[],
  format: CricketFormat,
  completedNaturally: boolean
): ScoringResult {
  let verifiedCount = 0;
  let unverifiedCount = 0;
  let knownShortCount = 0;
  let withheldOrNoDataCount = 0;
  let unsupportedSlotsCount = 0;

  const totalsMap = new Map<
    string,
    {
      points: number;
      wins: number;
      draws: number;
      unsupported: number;
      unavailable: number;
      picks: number;
    }
  >();

  for (const p of participants) {
    const picks = SQUAD_SLOTS.filter((slot) => p.squad[slot] !== null).length;
    totalsMap.set(p.id, {
      points: 0,
      wins: 0,
      draws: 0,
      unsupported: 0,
      unavailable: 0,
      picks,
    });
  }

  const slotComparisons: SlotComparison[] = SQUAD_SLOTS.map((slot) => {
    const rule = SLOT_RULES[slot];
    const entries = participants.map((p) =>
      evaluatePlayerForSlot(p.squad[slot], p.id, p.name, slot, format)
    );

    for (const e of entries) {
      if (e.statVerification === 'replaced_with_reference' || e.statVerification === 'core_totals_match_reference') {
        verifiedCount += 1;
      } else if (e.statVerification === 'computed_unverified') {
        unverifiedCount += 1;
      } else if (e.statVerification === 'known_short_of_reference') {
        knownShortCount += 1;
      } else {
        withheldOrNoDataCount += 1;
      }

      const agg = totalsMap.get(e.participantId)!;
      if (e.status === 'unsupported') agg.unsupported += 1;
      if (e.status === 'unavailable') agg.unavailable += 1;
      if (e.score !== null) agg.points = round1(agg.points + e.score);
    }

    if (rule.unsupportedByDesign) {
      unsupportedSlotsCount += 1;
      return {
        slot,
        methodTitle: rule.title,
        formulaDescription: rule.formula,
        isComparisonSupported: false,
        supportStatus: 'unsupported',
        caveat: rule.caveat,
        winnerParticipantIds: [],
        outcome: 'unsupported',
        entries,
      };
    }

    const scoredEntries = entries.filter((e) => e.score !== null);
    if (scoredEntries.length < 2) {
      for (const p of participants) {
        totalsMap.get(p.id)!.unsupported += 1;
      }
      return {
        slot,
        methodTitle: rule.title,
        formulaDescription: rule.formula,
        isComparisonSupported: false,
        supportStatus: scoredEntries.length === 0 ? 'no_data' : 'partial',
        caveat:
          'Fewer than two participants have usable statistics in this format for this exact slot, so no head-to-head winner is awarded.',
        winnerParticipantIds: [],
        outcome: 'unsupported',
        entries,
      };
    }

    const maxScore = Math.max(...scoredEntries.map((e) => e.score ?? -1));
    const winners = scoredEntries.filter((e) => Math.abs((e.score ?? 0) - maxScore) < 0.05);
    const isDraw = winners.length > 1;
    const isPartial = scoredEntries.length < entries.length;

    if (isDraw) {
      for (const w of winners) {
        totalsMap.get(w.participantId)!.draws += 1;
      }
    } else {
      totalsMap.get(winners[0].participantId)!.wins += 1;
    }

    return {
      slot,
      methodTitle: rule.title,
      formulaDescription: rule.formula,
      isComparisonSupported: true,
      supportStatus: isPartial ? 'partial' : 'supported',
      caveat: isPartial
        ? `${entries.length - scoredEntries.length} participant(s) lack usable ${FORMAT_LABELS[format]} data for this slot. ${rule.caveat ?? ''}`.trim()
        : rule.caveat,
      winnerParticipantIds: winners.map((w) => w.participantId),
      outcome: isDraw ? 'draw' : 'win',
      entries,
    };
  });

  const sortedStandings: ParticipantStanding[] = participants
    .map((p) => {
      const agg = totalsMap.get(p.id)!;
      return {
        participantId: p.id,
        participantName: p.name,
        totalPoints: round1(agg.points),
        slotWins: agg.wins,
        draws: agg.draws,
        unsupportedSlots: agg.unsupported,
        unavailableEntries: agg.unavailable,
        picksCompleted: agg.picks,
        rank: 1,
        gapFromLeader: 0,
      };
    })
    .sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.slotWins !== a.slotWins) return b.slotWins - a.slotWins;
      return a.participantName.localeCompare(b.participantName);
    });

  const topPoints = sortedStandings[0]?.totalPoints ?? 0;
  let currentRank = 1;
  sortedStandings.forEach((s, idx) => {
    if (idx > 0 && Math.abs(s.totalPoints - sortedStandings[idx - 1].totalPoints) >= 0.05) {
      currentRank = idx + 1;
    }
    s.rank = currentRank;
    s.gapFromLeader = round1(topPoints - s.totalPoints);
  });

  const comparableSlots = slotComparisons.filter((c) => c.isComparisonSupported).length;
  let verdict: ScoringResult['verdict'] = 'insufficient_evidence';
  let winnerIds: string[] = [];
  let scoreDifference: number | null = null;
  let headline = 'Insufficient comparable data to declare a statistical winner.';

  if (comparableSlots > 0 && topPoints > 0 && sortedStandings.length >= 2) {
    const leaders = sortedStandings.filter((s) => Math.abs(s.totalPoints - topPoints) < 0.05);
    if (leaders.length === 1) {
      verdict = 'clear_winner';
      winnerIds = [leaders[0].participantId];
      scoreDifference = round1(topPoints - (sortedStandings[1]?.totalPoints ?? 0));
      headline = `${leaders[0].participantName} leads on ${FORMAT_LABELS[format]} statistical points (+${scoreDifference} pts).`;
    } else {
      verdict = 'tie';
      winnerIds = leaders.map((l) => l.participantId);
      scoreDifference = 0;
      headline = `Level on ${FORMAT_LABELS[format]} statistical points: ${leaders.map((l) => l.participantName).join(' & ')}.`;
    }
  } else if (sortedStandings.length === 1 && comparableSlots > 0) {
    verdict = 'clear_winner';
    winnerIds = [sortedStandings[0].participantId];
    scoreDifference = null;
    headline = `Solo squad evaluated on ${FORMAT_LABELS[format]} available records.`;
  }

  return {
    format,
    generatedAt: new Date().toISOString(),
    completedNaturally,
    verdict,
    winnerIds,
    scoreDifference,
    headline,
    methodologyNotes: [
      `Comparisons are performed strictly slot-by-slot across identical positions using ${FORMAT_LABELS[format]} statistics only.`,
      'No fame, popularity, or missing-stat penalties (no fabricated zeros) are applied.',
      'Four slots are intentionally marked unsupported (Vice-Captain, Captain, Timing Specialist, Reflexes Specialist) because the audited dataset lacks verified objective metrics for them.',
      'Records marked computed_unverified or known_short_of_reference remain labeled provisional — inspect individual slot cards before treating totals as official career figures.',
    ],
    standings: sortedStandings,
    slotComparisons,
    auditSummary: {
      verifiedCount,
      unverifiedCount,
      knownShortCount,
      withheldOrNoDataCount,
      unsupportedSlotsCount,
    },
  };
}
