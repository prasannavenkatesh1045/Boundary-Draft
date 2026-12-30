export const CRICKET_FORMATS = ['test', 'odi', 't20i'] as const;
export type CricketFormat = (typeof CRICKET_FORMATS)[number];

export const FORMAT_LABELS: Record<CricketFormat, string> = {
  test: 'Test',
  odi: 'ODI',
  t20i: 'T20I',
};

export const SQUAD_SLOTS = [
  'Opening Batter 1',
  'Opening Batter 2',
  'Top-Order Batter',
  'Middle-Order Batter',
  'Wicketkeeper',
  'Finisher',
  'All-Rounder 1',
  'All-Rounder 2',
  'Spinner',
  'Fast Bowler 1',
  'Fast Bowler 2',
  'Death-Over Specialist',
  'Swing / New-Ball Specialist',
  'Specialist Fielder',
  'Reflexes Specialist',
  'Captain',
  'Vice-Captain',
  'Anchor Batter',
  'Timing Specialist',
  'Explosiveness Specialist',
] as const;

export type SquadSlot = (typeof SQUAD_SLOTS)[number];

export const SQUAD_SLOT_GROUPS: ReadonlyArray<{
  label: string;
  slots: ReadonlyArray<SquadSlot>;
}> = [
  {
    label: 'Batting Order',
    slots: [
      'Opening Batter 1',
      'Opening Batter 2',
      'Top-Order Batter',
      'Middle-Order Batter',
      'Wicketkeeper',
      'Finisher',
    ],
  },
  {
    label: 'Bowling Attack',
    slots: [
      'All-Rounder 1',
      'All-Rounder 2',
      'Spinner',
      'Fast Bowler 1',
      'Fast Bowler 2',
      'Death-Over Specialist',
      'Swing / New-Ball Specialist',
    ],
  },
  {
    label: 'Fielding & Leadership',
    slots: [
      'Specialist Fielder',
      'Reflexes Specialist',
      'Captain',
      'Vice-Captain',
    ],
  },
  {
    label: 'Tactical Profiles',
    slots: [
      'Anchor Batter',
      'Timing Specialist',
      'Explosiveness Specialist',
    ],
  },
];

export type StatVerificationStatus =
  | 'replaced_with_reference'
  | 'core_totals_match_reference'
  | 'computed_unverified'
  | 'known_short_of_reference'
  | 'withheld'
  | 'no_data';

export type RoleVerificationStatus =
  | 'computed'
  | 'provisional'
  | 'disputed'
  | 'unsupported';

export type RoleConfidence = 'high' | 'medium' | 'low';

export interface BattingStats {
  matches: number | null;
  innings: number | null;
  runs: number | null;
  batting_average: number | null;
  strike_rate: number | null;
  hundreds: number | null;
  fifties: number | null;
  highest_score: string | null;
}

export interface BowlingStats {
  matches: number | null;
  innings: number | null;
  wickets: number | null;
  bowling_average: number | null;
  economy_rate: number | null;
  bowling_strike_rate: number | null;
  best_bowling_figures: string | null;
}

export interface FieldingStats {
  catches: number | null;
  stumpings: number | null;
}

export interface FormatStats {
  batting: BattingStats | null;
  bowling: BowlingStats | null;
  fielding: FieldingStats | null;
}

export interface RoleDetail {
  role: string;
  role_confidence: RoleConfidence | string;
  role_evidence: string;
  role_metrics: Record<string, number | string | null> | null;
  verification: RoleVerificationStatus;
  audit_note: string | null;
}

export interface FormatStatVerification {
  status: StatVerificationStatus;
  source_url: string | null;
}

export interface AuditFlag {
  field?: string;
  issue?: string;
  severity?: string;
  detail?: string;
  [key: string]: unknown;
}

export interface PlayerRecord {
  player_id: string;
  name: string;
  country: string;
  generation: string | null;
  career_status: string | null;
  international_debut_year: number | null;
  retirement_year: number | null;
  career_fields_verification: string | null;
  batting_style: string | null;
  bowling_style: string | null;
  is_wicketkeeper: boolean;
  primary_role: string | null;
  secondary_roles: string[];
  role_details: RoleDetail[];
  stats: Record<CricketFormat, FormatStats | null>;
  stats_coverage: Record<CricketFormat, string>;
  last_covered_match_year: number | null;
  stats_cutoff: Record<CricketFormat, string>;
  player_image_url: string | null;
  image_source: string | null;
  image_license: string | null;
  cricinfo_id: string | null;
  cricsheet_id: string | null;
  data_sources: string[];
  audit_flags: Array<string | AuditFlag>;
  status_source: string | null;
  stats_verification: Record<CricketFormat, FormatStatVerification>;
  eligible_slots: string[];
  flagged_slots: string[];
}

export interface DatasetFile {
  metadata: {
    record_count: number;
    compiled: string;
    audited: string;
    note: string;
    stats_coverage: Record<
      CricketFormat,
      {
        first_match: string;
        last_match: string;
        matches: number;
      }
    >;
  };
  players: PlayerRecord[];
}

/**
 * Draft-safe projection sent to clients during the live draft.
 * Excludes raw career stats, role metrics, scores, or hidden rankings.
 */
export interface DraftRoleTag {
  role: string;
  verification: RoleVerificationStatus;
  audit_note: string | null;
}

export interface DraftPlayerCard {
  player_id: string;
  name: string;
  country: string;
  generation: string | null;
  career_status: string | null;
  international_debut_year: number | null;
  retirement_year: number | null;
  career_fields_verification: string | null;
  batting_style: string | null;
  bowling_style: string | null;
  is_wicketkeeper: boolean;
  primary_role: string | null;
  secondary_roles: string[];
  role_tags: DraftRoleTag[];
  eligible_slots: string[];
  flagged_slots: string[];
  player_image_url: string | null;
  data_availability_note: string;
  format_status: StatVerificationStatus;
}

export type RoomStatus = 'lobby' | 'active' | 'paused' | 'completed';

export interface ParticipantPublic {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  joinedAt: string;
  passesRemaining: number;
  picksCount: number;
  squad: Record<SquadSlot, DraftPlayerCard | null>;
}

export type ActivityType =
  | 'room_created'
  | 'player_joined'
  | 'player_reconnected'
  | 'player_disconnected'
  | 'draft_started'
  | 'pick_made'
  | 'player_passed'
  | 'draft_paused'
  | 'draft_resumed'
  | 'draft_completed';

export interface ActivityEvent {
  id: string;
  type: ActivityType;
  message: string;
  timestamp: string;
  participantName?: string;
  playerName?: string;
  slot?: SquadSlot;
}

export interface SlotEntryEvaluation {
  participantId: string;
  participantName: string;
  player: PlayerRecord | null;
  score: number | null;
  status: 'scored' | 'provisional' | 'disputed' | 'unsupported' | 'unavailable';
  summaryMetric: string;
  notes: string[];
  components: Array<{
    label: string;
    value: string;
    points: number;
  }>;
  statVerification: StatVerificationStatus | null;
  roleVerification: RoleVerificationStatus | null;
}

export interface SlotComparison {
  slot: SquadSlot;
  methodTitle: string;
  formulaDescription: string;
  isComparisonSupported: boolean;
  supportStatus: 'supported' | 'partial' | 'unsupported' | 'no_data';
  caveat: string | null;
  winnerParticipantIds: string[];
  outcome: 'win' | 'draw' | 'unsupported';
  entries: SlotEntryEvaluation[];
}

export interface ParticipantStanding {
  participantId: string;
  participantName: string;
  totalPoints: number;
  slotWins: number;
  draws: number;
  unsupportedSlots: number;
  unavailableEntries: number;
  picksCompleted: number;
  rank: number;
  gapFromLeader: number;
}

export interface ScoringResult {
  format: CricketFormat;
  generatedAt: string;
  completedNaturally: boolean;
  verdict: 'clear_winner' | 'tie' | 'insufficient_evidence';
  winnerIds: string[];
  scoreDifference: number | null;
  headline: string;
  methodologyNotes: string[];
  standings: ParticipantStanding[];
  slotComparisons: SlotComparison[];
  auditSummary: {
    verifiedCount: number;
    unverifiedCount: number;
    knownShortCount: number;
    withheldOrNoDataCount: number;
    unsupportedSlotsCount: number;
  };
}

export interface SquadAIProfile {
  participantId: string;
  participantName: string;
  battingStrength: string;
  openingCombination: string;
  middleOrderStability: string;
  finishingAbility: string;
  bowlingBalance: string;
  paceAndSpinCombination: string;
  allRounderContribution: string;
  fieldingStrength: string;
  leadershipCombination: string;
  overallSquadBalance: string;
  majorStrengths: string[];
  majorWeaknesses: string[];
  formatSuitability: string;
}

export interface DraftAIAnalysis {
  generatedAt: string;
  model: string;
  executiveSummary: string;
  dataReliabilityDisclaimer: string;
  squads: SquadAIProfile[];
}

export interface RoomPublicState {
  code: string;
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
  currentParticipantId: string | null;
  nextParticipantId: string | null;
  currentPlayer: DraftPlayerCard | null;
  remainingPoolCount: number;
  totalDatasetCount: number;
  passedCount: number;
  pickedCount: number;
  totalTargetPicks: number;
  participants: ParticipantPublic[];
  activity: ActivityEvent[];
  scoring: ScoringResult | null;
  aiAnalysis: DraftAIAnalysis | null;
}

export interface SavedSession {
  roomCode: string;
  participantId: string;
  participantToken: string;
  hostToken?: string;
  displayName: string;
}

export type ClientWSMessage =
  | {
      type: 'join_room';
      roomCode: string;
      displayName?: string;
      participantToken?: string;
      hostToken?: string;
    }
  | {
      type: 'start_draft';
    }
  | {
      type: 'pause_draft';
    }
  | {
      type: 'resume_draft';
    }
  | {
      type: 'end_draft';
    }
  | {
      type: 'pick_player';
      slot: SquadSlot;
      playerId: string;
    }
  | {
      type: 'pass_player';
      playerId: string;
    }
  | {
      type: 'ping';
    };

export type ServerWSMessage =
  | {
      type: 'session';
      participantId: string;
      participantToken: string;
      isHost: boolean;
      roomCode: string;
    }
  | {
      type: 'room_state';
      room: RoomPublicState;
    }
  | {
      type: 'error';
      message: string;
      code?: string;
    }
  | {
      type: 'pong';
    };
