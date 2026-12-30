import type {
  CricketFormat,
  DraftPlayerCard,
  PlayerRecord,
  StatVerificationStatus,
} from './types.ts';

export const STAT_STATUS_META: Record<
  StatVerificationStatus,
  {
    label: string;
    shortLabel: string;
    isVerifiedReference: boolean;
    hasUsableFigures: boolean;
    tone: 'emerald' | 'sky' | 'amber' | 'rose' | 'slate';
  }
> = {
  replaced_with_reference: {
    label: 'Replaced with reference career totals',
    shortLabel: 'Reference verified',
    isVerifiedReference: true,
    hasUsableFigures: true,
    tone: 'emerald',
  },
  core_totals_match_reference: {
    label: 'Core totals match reference',
    shortLabel: 'Matches reference',
    isVerifiedReference: true,
    hasUsableFigures: true,
    tone: 'emerald',
  },
  computed_unverified: {
    label: 'Computed from Cricsheet (unverified against career record)',
    shortLabel: 'Unverified',
    isVerifiedReference: false,
    hasUsableFigures: true,
    tone: 'amber',
  },
  known_short_of_reference: {
    label: 'Known short of official career reference',
    shortLabel: 'Short of reference',
    isVerifiedReference: false,
    hasUsableFigures: true,
    tone: 'rose',
  },
  withheld: {
    label: 'Withheld — career predates ball-by-ball coverage',
    shortLabel: 'Withheld',
    isVerifiedReference: false,
    hasUsableFigures: false,
    tone: 'slate',
  },
  no_data: {
    label: 'No covered matches in dataset',
    shortLabel: 'Data unavailable',
    isVerifiedReference: false,
    hasUsableFigures: false,
    tone: 'slate',
  },
};

export function toDraftPlayerCard(
  player: PlayerRecord,
  format: CricketFormat
): DraftPlayerCard {
  const formatVerif = player.stats_verification[format]?.status ?? 'no_data';
  const hasStats = player.stats[format] !== null;

  let dataAvailabilityNote = 'Data unavailable in selected format';
  if (formatVerif === 'withheld') {
    dataAvailabilityNote = 'Career predates covered data (stats withheld)';
  } else if (formatVerif === 'no_data') {
    dataAvailabilityNote = 'No covered matches in this format';
  } else if (hasStats && (formatVerif === 'replaced_with_reference' || formatVerif === 'core_totals_match_reference')) {
    dataAvailabilityNote = 'Reference-checked format figures available post-draft';
  } else if (hasStats && formatVerif === 'known_short_of_reference') {
    dataAvailabilityNote = 'Partial format figures available post-draft (known short)';
  } else if (hasStats) {
    dataAvailabilityNote = 'Unverified format figures available post-draft';
  }

  return {
    player_id: player.player_id,
    name: player.name,
    country: player.country,
    generation: player.generation,
    career_status: player.career_status,
    international_debut_year: player.international_debut_year,
    retirement_year: player.retirement_year,
    career_fields_verification: player.career_fields_verification,
    batting_style: player.batting_style,
    bowling_style: player.bowling_style,
    is_wicketkeeper: player.is_wicketkeeper,
    primary_role: player.primary_role,
    secondary_roles: player.secondary_roles,
    role_tags: (player.role_details ?? []).map((r) => ({
      role: r.role,
      verification: r.verification,
      audit_note: r.audit_note,
    })),
    eligible_slots: player.eligible_slots ?? [],
    flagged_slots: player.flagged_slots ?? [],
    player_image_url: player.player_image_url,
    data_availability_note: dataAvailabilityNote,
    format_status: formatVerif,
  };
}

export function formatNumber(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '–';
  }
  return decimals > 0
    ? value.toFixed(decimals)
    : Math.round(value).toLocaleString('en-US');
}

export function formatStatOrUnavailable(
  value: number | string | null | undefined,
  decimals = 0
): string {
  if (value === null || value === undefined || value === '') {
    return 'Data unavailable';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (Number.isNaN(value)) {
    return 'Data unavailable';
  }
  return decimals > 0
    ? value.toFixed(decimals)
    : Math.round(value).toLocaleString('en-US');
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatCareerSpan(
  debutYear: number | null,
  retirementYear: number | null,
  status: string | null
): string {
  if (!debutYear) return 'Career years unavailable';
  if (retirementYear) return `${debutYear}–${retirementYear}`;
  if (status && status.toLowerCase().includes('active')) return `${debutYear}–present`;
  return `Debut ${debutYear}`;
}
