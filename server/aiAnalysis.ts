import { GoogleGenAI } from '@google/genai';
import {
  FORMAT_LABELS,
  type DraftAIAnalysis,
  type ScoringResult,
} from '../src/shared/types.ts';

const ANALYSIS_MODEL = 'gemini-helium';

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: { type: 'string' },
    dataReliabilityDisclaimer: { type: 'string' },
    squads: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          participantId: { type: 'string' },
          participantName: { type: 'string' },
          battingStrength: { type: 'string' },
          openingCombination: { type: 'string' },
          middleOrderStability: { type: 'string' },
          finishingAbility: { type: 'string' },
          bowlingBalance: { type: 'string' },
          paceAndSpinCombination: { type: 'string' },
          allRounderContribution: { type: 'string' },
          fieldingStrength: { type: 'string' },
          leadershipCombination: { type: 'string' },
          overallSquadBalance: { type: 'string' },
          majorStrengths: {
            type: 'array',
            items: { type: 'string' },
          },
          majorWeaknesses: {
            type: 'array',
            items: { type: 'string' },
          },
          formatSuitability: { type: 'string' },
        },
        required: [
          'participantId',
          'participantName',
          'battingStrength',
          'openingCombination',
          'middleOrderStability',
          'finishingAbility',
          'bowlingBalance',
          'paceAndSpinCombination',
          'allRounderContribution',
          'fieldingStrength',
          'leadershipCombination',
          'overallSquadBalance',
          'majorStrengths',
          'majorWeaknesses',
          'formatSuitability',
        ],
      },
    },
  },
  required: ['executiveSummary', 'dataReliabilityDisclaimer', 'squads'],
};

export async function generateSquadAIAnalysis(
  scoring: ScoringResult
): Promise<DraftAIAnalysis> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in your environment secrets to enable AI squad analysis.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const compactPayload = {
    format: FORMAT_LABELS[scoring.format],
    verdict: scoring.verdict,
    headline: scoring.headline,
    scoreDifference: scoring.scoreDifference,
    auditSummary: scoring.auditSummary,
    standings: scoring.standings,
    slots: scoring.slotComparisons.map((c) => ({
      slot: c.slot,
      outcome: c.outcome,
      supportStatus: c.supportStatus,
      caveat: c.caveat,
      entries: c.entries.map((e) => ({
        participantId: e.participantId,
        participantName: e.participantName,
        playerName: e.player?.name ?? null,
        country: e.player?.country ?? null,
        battingStyle: e.player?.batting_style ?? null,
        bowlingStyle: e.player?.bowling_style ?? null,
        isWicketkeeper: e.player?.is_wicketkeeper ?? null,
        score: e.score,
        status: e.status,
        summaryMetric: e.summaryMetric,
        statVerification: e.statVerification,
        roleVerification: e.roleVerification,
        notes: e.notes,
      })),
    })),
  };

  const systemInstruction = [
    'You are an international cricket analyst explaining the output of a deterministic, audited squad-draft scoring engine.',
    'STRICT RULES:',
    '1. Never invent statistics, averages, strike rates, wickets, trophies, or retirement years not present in the provided JSON.',
    '2. Never override the deterministic scoring engine standings, slot wins, or verdict.',
    '3. If a player has status "unavailable", "withheld", "no_data", or "unsupported", state clearly that data is unavailable or unsupported instead of guessing quality from fame.',
    '4. Flag provisional/unverified/known_short_of_reference and disputed role assignments honestly wherever relevant.',
    '5. Keep each section crisp, insightful, specific to the named players and exact slot metrics, and written like a broadcast post-match review.',
    '6. Cover every participant present in standings, preserving exact participantId and participantName values.',
    '7. Provide 2-4 concise bullet points each for majorStrengths and majorWeaknesses.',
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: ANALYSIS_MODEL,
    system_instruction: systemInstruction,
    input: `Analyze this completed ${FORMAT_LABELS[scoring.format]} cricket squad draft comparison strictly from the audited JSON below:\n\n${JSON.stringify(compactPayload)}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: ANALYSIS_SCHEMA,
    },
  });

  const text = interaction.output_text;
  if (!text) {
    throw new Error('AI analysis returned an empty response.');
  }

  let parsed: Omit<DraftAIAnalysis, 'generatedAt' | 'model'>;
  try {
    parsed = JSON.parse(text) as Omit<DraftAIAnalysis, 'generatedAt' | 'model'>;
  } catch {
    throw new Error('AI analysis returned malformed JSON.');
  }

  return {
    generatedAt: new Date().toISOString(),
    model: ANALYSIS_MODEL,
    executiveSummary: parsed.executiveSummary,
    dataReliabilityDisclaimer: parsed.dataReliabilityDisclaimer,
    squads: parsed.squads,
  };
}
