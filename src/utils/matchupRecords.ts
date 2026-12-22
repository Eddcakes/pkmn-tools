import {
  formatDeckArchetype,
  formatDeckDisplayLabel,
  normalizePokemonSlug
} from "./deckArchetype";
import type { MatchupDeckFilters } from "./matchupRecordFilters";

export type MatchupResult = "win" | "loss" | "tie";

export const MATCHUP_RESULT_OPTIONS: Array<{
  value: MatchupResult;
  label: string;
}> = [
  { value: "win", label: "Win" },
  { value: "loss", label: "Loss" },
  { value: "tie", label: "Tie" }
];

export interface MatchupRecord {
  id: string;
  userPrimaryPokemon: string;
  userSecondaryPokemon?: string;
  opponentPrimaryPokemon: string;
  opponentSecondaryPokemon?: string;
  format?: string;
  latestSet?: string;
  result: MatchupResult;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMatchupRecordInput {
  result: MatchupResult;
  userPrimaryPokemon: string;
  userSecondaryPokemon?: string;
  opponentPrimaryPokemon: string;
  opponentSecondaryPokemon?: string;
  format?: string;
  latestSet?: string;
  notes?: string;
}

export type UpdateMatchupRecordInput = Partial<CreateMatchupRecordInput>;

export interface MatchupRecordDraft {
  userPrimaryPokemon: string;
  userSecondaryPokemon: string;
  opponentPrimaryPokemon: string;
  opponentSecondaryPokemon: string;
  result: MatchupResult | "";
  format: string;
  latestSet: string;
  notes: string;
}

export function normalizeMatchupSet(value?: unknown): string | undefined {
  return typeof value === "string"
    ? value.trim().toUpperCase() || undefined
    : undefined;
}

export function validateMatchupRecordDraft(
  draft: MatchupRecordDraft
): { ok: true; data: CreateMatchupRecordInput } | { ok: false; error: string } {
  const userPrimary = normalizePokemonSlug(draft.userPrimaryPokemon);
  if (!userPrimary) {
    return {
      ok: false,
      error: "Please select a primary Pokemon for your deck"
    };
  }

  const userSecondary = normalizePokemonSlug(draft.userSecondaryPokemon);
  if (draft.userSecondaryPokemon.trim() && !userSecondary) {
    return {
      ok: false,
      error: "Please select a valid secondary Pokemon for your deck"
    };
  }

  const opponentPrimary = normalizePokemonSlug(draft.opponentPrimaryPokemon);
  if (!opponentPrimary) {
    return {
      ok: false,
      error: "Please select a primary Pokemon for the opponent deck"
    };
  }

  const opponentSecondary = normalizePokemonSlug(
    draft.opponentSecondaryPokemon
  );
  if (draft.opponentSecondaryPokemon.trim() && !opponentSecondary) {
    return {
      ok: false,
      error: "Please select a valid secondary Pokemon for the opponent deck"
    };
  }

  if (!draft.result) {
    return { ok: false, error: "Please select match result" };
  }

  const format = draft.format.trim() || undefined;
  const latestSet = normalizeMatchupSet(draft.latestSet);
  if (format && !latestSet) {
    return {
      ok: false,
      error: "Please select latest set when format is selected"
    };
  }

  return {
    ok: true,
    data: {
      userPrimaryPokemon: userPrimary,
      userSecondaryPokemon: userSecondary,
      opponentPrimaryPokemon: opponentPrimary,
      opponentSecondaryPokemon: opponentSecondary,
      result: draft.result,
      format,
      latestSet,
      notes: draft.notes.trim() || undefined
    }
  };
}

export type WinRateTier =
  | "veryLow"
  | "low"
  | "belowAverage"
  | "average"
  | "aboveAverage"
  | "high"
  | "veryHigh"
  | "noData";

export const WIN_RATE_TIERS: ReadonlyArray<{
  tier: WinRateTier;
  label: string;
  minWinRate?: number;
}> = [
  { tier: "veryLow", label: "< 20%", minWinRate: 0 },
  { tier: "low", label: "20-35%", minWinRate: 0.2 },
  { tier: "belowAverage", label: "35-45%", minWinRate: 0.35 },
  { tier: "average", label: "45-55%", minWinRate: 0.45 },
  { tier: "aboveAverage", label: "55-65%", minWinRate: 0.55 },
  { tier: "high", label: "65-80%", minWinRate: 0.65 },
  { tier: "veryHigh", label: "≥ 80%", minWinRate: 0.8 },
  { tier: "noData", label: "No Data" }
];

export interface MatchupCounts {
  wins: number;
  losses: number;
  ties: number;
}

export interface MatchupChartColumn {
  key: string;
  label: string;
  deckFilter: MatchupDeckFilters;
}

export interface MatchupChartCell {
  key: string;
  opponentLabel: string;
  winRate: number | null;
  tier: WinRateTier;
  counts: MatchupCounts;
  deckFilter: MatchupDeckFilters;
}

export interface MatchupChartRow {
  key: string;
  label: string;
  deckFilter: MatchupDeckFilters;
  totals: MatchupCounts;
  cells: MatchupChartCell[];
}

export interface MatchupChartModel {
  columns: MatchupChartColumn[];
  rows: MatchupChartRow[];
}

interface ArchetypeMeta {
  key: string;
  primary: string;
  secondary: string;
  label: string;
}

function getWinRateTier(winRate: number | null): WinRateTier {
  if (winRate === null) {
    return "noData";
  }

  for (let i = WIN_RATE_TIERS.length - 1; i >= 0; i--) {
    const { tier, minWinRate } = WIN_RATE_TIERS[i];
    if (minWinRate !== undefined && winRate >= minWinRate) {
      return tier;
    }
  }

  return "veryLow";
}

function recordArchetypeMeta(
  map: Map<string, ArchetypeMeta>,
  key: string,
  primary: string,
  secondary: string | undefined
): void {
  if (map.has(key)) {
    return;
  }

  map.set(key, {
    key,
    primary,
    secondary: secondary ?? "",
    label: formatDeckDisplayLabel(primary, secondary) || key
  });
}

export function buildMatchupChart(records: MatchupRecord[]): MatchupChartModel {
  const userArchetypes = new Map<string, ArchetypeMeta>();
  const opponentArchetypes = new Map<string, ArchetypeMeta>();
  const statsMatrix = new Map<string, Map<string, MatchupCounts>>();

  for (const record of records) {
    const userPrimary = normalizePokemonSlug(record.userPrimaryPokemon);
    const oppPrimary = normalizePokemonSlug(record.opponentPrimaryPokemon);
    if (!userPrimary || !oppPrimary) {
      continue;
    }

    const userSecondary = normalizePokemonSlug(record.userSecondaryPokemon);
    const oppSecondary = normalizePokemonSlug(record.opponentSecondaryPokemon);
    const userKey = formatDeckArchetype(userPrimary, userSecondary);
    const oppKey = formatDeckArchetype(oppPrimary, oppSecondary);

    recordArchetypeMeta(userArchetypes, userKey, userPrimary, userSecondary);
    recordArchetypeMeta(opponentArchetypes, oppKey, oppPrimary, oppSecondary);

    let rowStats = statsMatrix.get(userKey);
    if (!rowStats) {
      rowStats = new Map();
      statsMatrix.set(userKey, rowStats);
    }

    let cellStats = rowStats.get(oppKey);
    if (!cellStats) {
      cellStats = { wins: 0, losses: 0, ties: 0 };
      rowStats.set(oppKey, cellStats);
    }

    if (record.result === "win") cellStats.wins++;
    else if (record.result === "loss") cellStats.losses++;
    else if (record.result === "tie") cellStats.ties++;
  }

  const sortedUsers = Array.from(userArchetypes.values()).toSorted((a, b) =>
    a.key.localeCompare(b.key)
  );
  const sortedOpponents = Array.from(opponentArchetypes.values()).toSorted(
    (a, b) => a.key.localeCompare(b.key)
  );

  const columns: MatchupChartColumn[] = sortedOpponents.map((opp) => ({
    key: opp.key,
    label: opp.label,
    deckFilter: {
      userPrimary: "",
      userSecondary: "",
      opponentPrimary: opp.primary,
      opponentSecondary: opp.secondary
    }
  }));

  const rows: MatchupChartRow[] = sortedUsers.map((user) => {
    const totals: MatchupCounts = { wins: 0, losses: 0, ties: 0 };

    const cells: MatchupChartCell[] = sortedOpponents.map((opp) => {
      const stats = statsMatrix.get(user.key)?.get(opp.key);
      const counts: MatchupCounts = stats
        ? { wins: stats.wins, losses: stats.losses, ties: stats.ties }
        : { wins: 0, losses: 0, ties: 0 };
      const total = counts.wins + counts.losses + counts.ties;
      const winRate =
        total > 0 ? Math.round((counts.wins / total) * 100) / 100 : null;

      if (total > 0) {
        totals.wins += counts.wins;
        totals.losses += counts.losses;
        totals.ties += counts.ties;
      }

      return {
        key: opp.key,
        opponentLabel: opp.label,
        winRate,
        tier: getWinRateTier(winRate),
        counts,
        deckFilter: {
          userPrimary: user.primary,
          userSecondary: user.secondary,
          opponentPrimary: opp.primary,
          opponentSecondary: opp.secondary
        }
      };
    });

    return {
      key: user.key,
      label: user.label,
      deckFilter: {
        userPrimary: user.primary,
        userSecondary: user.secondary,
        opponentPrimary: "",
        opponentSecondary: ""
      },
      totals,
      cells
    };
  });

  return { columns, rows };
}
