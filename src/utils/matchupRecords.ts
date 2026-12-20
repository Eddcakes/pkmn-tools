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
  userArchetype: string;
  opponentArchetype: string;
  userPrimaryPokemon?: string;
  userSecondaryPokemon?: string;
  opponentPrimaryPokemon?: string;
  opponentSecondaryPokemon?: string;
  format?: string;
  latestSet?: string;
  result: MatchupResult;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface MatchupChartData {
  // Archetypes the user has played (rows)
  userArchetypes: string[];
  // All archetypes faced (columns)
  opponentArchetypes: string[];
  // userArchetype -> opponentArchetype -> winRate
  matrix: Map<string, Map<string, number>>;
  // userArchetype -> opponentArchetype -> counts
  counts: Map<
    string,
    Map<string, { wins: number; losses: number; ties: number }>
  >;
  // userArchetype -> total counts across all opponents
  rowTotals: Map<string, { wins: number; losses: number; ties: number }>;
  // archetype label -> the actual primary/secondary Pokemon fields it was built from
  archetypePokemon: Map<string, { primary: string; secondary: string }>;
}

export function getMatchupChartData(
  records: MatchupRecord[]
): MatchupChartData {
  const userArchetypesSet = new Set<string>();
  const opponentArchetypesSet = new Set<string>();

  for (const record of records) {
    userArchetypesSet.add(record.userArchetype.toLowerCase());
    opponentArchetypesSet.add(record.opponentArchetype.toLowerCase());
  }

  const userArchetypes = Array.from(userArchetypesSet).toSorted();
  const opponentArchetypes = Array.from(opponentArchetypesSet).toSorted();

  const archetypePokemon = new Map<
    string,
    { primary: string; secondary: string }
  >();
  for (const record of records) {
    const userArch = record.userArchetype.toLowerCase();
    if (!archetypePokemon.has(userArch)) {
      archetypePokemon.set(userArch, {
        primary: record.userPrimaryPokemon?.toLowerCase() ?? "",
        secondary: record.userSecondaryPokemon?.toLowerCase() ?? ""
      });
    }

    const oppArch = record.opponentArchetype.toLowerCase();
    if (!archetypePokemon.has(oppArch)) {
      archetypePokemon.set(oppArch, {
        primary: record.opponentPrimaryPokemon?.toLowerCase() ?? "",
        secondary: record.opponentSecondaryPokemon?.toLowerCase() ?? ""
      });
    }
  }

  const statsMatrix = new Map<
    string,
    Map<string, { wins: number; losses: number; ties: number }>
  >();

  for (const record of records) {
    const userArch = record.userArchetype.toLowerCase();
    const oppArch = record.opponentArchetype.toLowerCase();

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
