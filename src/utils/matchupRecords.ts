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

export type WinRateTier =
  | "veryLow"
  | "low"
  | "belowAverage"
  | "average"
  | "aboveAverage"
  | "high"
  | "veryHigh"
  | "noData";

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
  primary: string;
  secondary: string;
  label: string;
}

function getWinRateTier(winRate: number | null): WinRateTier {
  if (winRate === null) return "noData";
  if (winRate >= 0.8) return "veryHigh";
  if (winRate >= 0.65) return "high";
  if (winRate >= 0.55) return "aboveAverage";
  if (winRate >= 0.45) return "average";
  if (winRate >= 0.35) return "belowAverage";
  if (winRate >= 0.2) return "low";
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
    primary,
    secondary: secondary ?? "",
    label: formatDeckDisplayLabel(primary, secondary) || key
  });
}

export function buildMatchupChart(records: MatchupRecord[]): MatchupChartModel {
  const userKeysSet = new Set<string>();
  const opponentKeysSet = new Set<string>();
  const archetypes = new Map<string, ArchetypeMeta>();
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

    userKeysSet.add(userKey);
    opponentKeysSet.add(oppKey);
    recordArchetypeMeta(archetypes, userKey, userPrimary, userSecondary);
    recordArchetypeMeta(archetypes, oppKey, oppPrimary, oppSecondary);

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

  const userKeys = Array.from(userKeysSet).toSorted();
  const opponentKeys = Array.from(opponentKeysSet).toSorted();

  const columns: MatchupChartColumn[] = opponentKeys.map((key) => {
    const meta = archetypes.get(key)!;
    return {
      key,
      label: meta.label,
      deckFilter: {
        userPrimary: "",
        userSecondary: "",
        opponentPrimary: meta.primary,
        opponentSecondary: meta.secondary
      }
    };
  });

  const rows: MatchupChartRow[] = userKeys.map((userKey) => {
    const userMeta = archetypes.get(userKey)!;
    const totals: MatchupCounts = { wins: 0, losses: 0, ties: 0 };

    const cells: MatchupChartCell[] = opponentKeys.map((oppKey) => {
      const oppMeta = archetypes.get(oppKey)!;
      const stats = statsMatrix.get(userKey)?.get(oppKey);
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
        key: oppKey,
        opponentLabel: oppMeta.label,
        winRate,
        tier: getWinRateTier(winRate),
        counts,
        deckFilter: {
          userPrimary: userMeta.primary,
          userSecondary: userMeta.secondary,
          opponentPrimary: oppMeta.primary,
          opponentSecondary: oppMeta.secondary
        }
      };
    });

    return {
      key: userKey,
      label: userMeta.label,
      deckFilter: {
        userPrimary: userMeta.primary,
        userSecondary: userMeta.secondary,
        opponentPrimary: "",
        opponentSecondary: ""
      },
      totals,
      cells
    };
  });

  return { columns, rows };
}
