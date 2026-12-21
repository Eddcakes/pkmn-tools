import { formatDeckArchetype, normalizePokemonSlug } from "./deckArchetype";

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
  updatedAt?: string;
}

export interface MatchupChartData {
  // Row keys derived from the player's deck primary and secondary Pokemon.
  userArchetypes: string[];
  // Column keys derived from the opponent's deck primary and secondary Pokemon.
  opponentArchetypes: string[];
  // Maps each player deck key to a map of opponent deck keys and win rates.
  matrix: Map<string, Map<string, number>>;
  // Maps each player deck key to a map of opponent deck keys and game counts.
  counts: Map<
    string,
    Map<string, { wins: number; losses: number; ties: number }>
  >;
  // Maps each player deck key to total game counts across all opponents.
  rowTotals: Map<string, { wins: number; losses: number; ties: number }>;
  // Maps each derived deck key to its primary and secondary Pokemon slugs.
  archetypePokemon: Map<string, { primary: string; secondary: string }>;
}

export function getMatchupChartData(
  records: MatchupRecord[]
): MatchupChartData {
  const userArchetypesSet = new Set<string>();
  const opponentArchetypesSet = new Set<string>();
  const archetypePokemon = new Map<
    string,
    { primary: string; secondary: string }
  >();
  const statsMatrix = new Map<
    string,
    Map<string, { wins: number; losses: number; ties: number }>
  >();

  for (const record of records) {
    const userPrimary = normalizePokemonSlug(record.userPrimaryPokemon);
    const oppPrimary = normalizePokemonSlug(record.opponentPrimaryPokemon);
    if (!userPrimary || !oppPrimary) {
      continue;
    }

    const userSecondary = normalizePokemonSlug(record.userSecondaryPokemon);
    const oppSecondary = normalizePokemonSlug(record.opponentSecondaryPokemon);
    const userArch = formatDeckArchetype(userPrimary, userSecondary);
    const oppArch = formatDeckArchetype(oppPrimary, oppSecondary);

    userArchetypesSet.add(userArch);
    opponentArchetypesSet.add(oppArch);

    if (!archetypePokemon.has(userArch)) {
      archetypePokemon.set(userArch, {
        primary: userPrimary,
        secondary: userSecondary ?? ""
      });
    }

    if (!archetypePokemon.has(oppArch)) {
      archetypePokemon.set(oppArch, {
        primary: oppPrimary,
        secondary: oppSecondary ?? ""
      });
    }

    let userStats = statsMatrix.get(userArch);
    if (!userStats) {
      userStats = new Map();
      statsMatrix.set(userArch, userStats);
    }

    let matchupStats = userStats.get(oppArch);
    if (!matchupStats) {
      matchupStats = { wins: 0, losses: 0, ties: 0 };
      userStats.set(oppArch, matchupStats);
    }

    if (record.result === "win") {
      matchupStats.wins++;
    } else if (record.result === "loss") {
      matchupStats.losses++;
    } else if (record.result === "tie") {
      matchupStats.ties++;
    }
  }

  const userArchetypes = Array.from(userArchetypesSet).toSorted();
  const opponentArchetypes = Array.from(opponentArchetypesSet).toSorted();

  const matrix = new Map<string, Map<string, number>>();
  const counts = new Map<
    string,
    Map<string, { wins: number; losses: number; ties: number }>
  >();
  const rowTotals = new Map<
    string,
    { wins: number; losses: number; ties: number }
  >();

  for (const userArch of userArchetypes) {
    const winRateMap = new Map<string, number>();
    const countsMap = new Map<
      string,
      { wins: number; losses: number; ties: number }
    >();
    const rowTotal = { wins: 0, losses: 0, ties: 0 };
    matrix.set(userArch, winRateMap);
    counts.set(userArch, countsMap);
    rowTotals.set(userArch, rowTotal);

    for (const oppArch of opponentArchetypes) {
      const stats = statsMatrix.get(userArch)?.get(oppArch);
      if (stats) {
        const total = stats.wins + stats.losses + stats.ties;
        if (total > 0) {
          rowTotal.wins += stats.wins;
          rowTotal.losses += stats.losses;
          rowTotal.ties += stats.ties;
          const winRate = stats.wins / total;
          winRateMap.set(oppArch, Math.round(winRate * 100) / 100);
          countsMap.set(oppArch, {
            wins: stats.wins,
            losses: stats.losses,
            ties: stats.ties
          });
        } else {
          winRateMap.set(oppArch, -1);
          countsMap.set(oppArch, { wins: 0, losses: 0, ties: 0 });
        }
      } else {
        winRateMap.set(oppArch, -1);
        countsMap.set(oppArch, { wins: 0, losses: 0, ties: 0 });
      }
    }
  }

  return {
    userArchetypes,
    opponentArchetypes,
    matrix,
    counts,
    archetypePokemon,
    rowTotals
  };
}
