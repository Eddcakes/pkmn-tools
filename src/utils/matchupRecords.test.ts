import { describe, expect, it } from "vitest";

import {
  buildMatchupChart,
  type MatchupRecord,
  type MatchupResult
} from "@/utils/matchupRecords";

function makeRecord(
  id: string,
  userPrimaryPokemon: string,
  opponentPrimaryPokemon: string,
  result: MatchupResult,
  options: {
    userSecondaryPokemon?: string;
    opponentSecondaryPokemon?: string;
  } = {}
): MatchupRecord {
  return {
    id,
    userPrimaryPokemon,
    userSecondaryPokemon: options.userSecondaryPokemon,
    opponentPrimaryPokemon,
    opponentSecondaryPokemon: options.opponentSecondaryPokemon,
    result,
    createdAt: "2026-08-10T10:00:00.000Z",
    updatedAt: "2026-08-10T10:00:00.000Z"
  };
}

describe("buildMatchupChart", () => {
  it("returns an empty chart when no valid records exist", () => {
    expect(buildMatchupChart([])).toEqual({ columns: [], rows: [] });
    expect(
      buildMatchupChart([
        makeRecord("bad-1", "not-a-pokemon", "charizard", "win"),
        makeRecord("bad-2", "charizard", "", "loss")
      ])
    ).toEqual({ columns: [], rows: [] });
  });

  it("groups normalized Deck Archetypes, sorts alphabetically, calculates win rates with ties, row totals, labels, and deck filters", () => {
    const chart = buildMatchupChart([
      makeRecord("1", "Raging Bolt", "Charizard", "win", {
        userSecondaryPokemon: "Ogerpon",
        opponentSecondaryPokemon: "Pidgeot"
      }),
      makeRecord("2", "raging-bolt", "charizard", "loss", {
        userSecondaryPokemon: "ogerpon",
        opponentSecondaryPokemon: "pidgeot"
      }),
      makeRecord("3", "raging-bolt", "charizard", "tie", {
        userSecondaryPokemon: "ogerpon",
        opponentSecondaryPokemon: "pidgeot"
      }),
      makeRecord("4", "dragapult", "gardevoir", "win"),
      makeRecord("5", "raging-bolt", "gardevoir", "win", {
        userSecondaryPokemon: "ogerpon"
      })
    ]);

    expect(chart.columns).toEqual([
      {
        key: "charizard + pidgeot",
        label: "Charizard + Pidgeot",
        deckFilter: {
          userPrimary: "",
          userSecondary: "",
          opponentPrimary: "charizard",
          opponentSecondary: "pidgeot"
        }
      },
      {
        key: "gardevoir",
        label: "Gardevoir",
        deckFilter: {
          userPrimary: "",
          userSecondary: "",
          opponentPrimary: "gardevoir",
          opponentSecondary: ""
        }
      }
    ]);

    expect(chart.rows.map((r) => r.key)).toEqual([
      "dragapult",
      "raging-bolt + ogerpon"
    ]);

    const [dragapult, bolt] = chart.rows;
    expect(dragapult.label).toBe("Dragapult");
    expect(dragapult.totals).toEqual({ wins: 1, losses: 0, ties: 0 });
    expect(dragapult.deckFilter).toEqual({
      userPrimary: "dragapult",
      userSecondary: "",
      opponentPrimary: "",
      opponentSecondary: ""
    });

    // Dragapult vs Charizard/Pidgeot: no games played
    expect(dragapult.cells[0]).toEqual({
      key: "charizard + pidgeot",
      opponentLabel: "Charizard + Pidgeot",
      winRate: null,
      tier: "noData",
      counts: { wins: 0, losses: 0, ties: 0 },
      deckFilter: {
        userPrimary: "dragapult",
        userSecondary: "",
        opponentPrimary: "charizard",
        opponentSecondary: "pidgeot"
      }
    });

    // Dragapult vs Gardevoir: 1-0-0 -> 1.00 (veryHigh)
    expect(dragapult.cells[1]).toMatchObject({
      winRate: 1,
      tier: "veryHigh",
      counts: { wins: 1, losses: 0, ties: 0 }
    });

    // Raging Bolt / Ogerpon: 1-1-1 vs Charizard/Pidgeot (0.33, low) + 1-0-0 vs Gardevoir (1.00, veryHigh)
    expect(bolt.label).toBe("Raging Bolt + Ogerpon");
    expect(bolt.totals).toEqual({ wins: 2, losses: 1, ties: 1 });
    expect(bolt.cells[0]).toMatchObject({
      winRate: 0.33,
      tier: "low",
      counts: { wins: 1, losses: 1, ties: 1 }
    });
    expect(bolt.cells[1]).toMatchObject({
      winRate: 1,
      tier: "veryHigh",
      counts: { wins: 1, losses: 0, ties: 0 }
    });
  });

  it("assigns every WinRateTier threshold accurately", () => {
    // 10 games per opponent to hit exact percentages:
    // 10% (veryLow), 20% (low), 40% (belowAverage), 50% (average), 60% (aboveAverage), 70% (high), 80% (veryHigh)
    const opponents: Array<[string, number]> = [
      ["abra", 1],
      ["bulbasaur", 2],
      ["charmander", 4],
      ["ditto", 5],
      ["eevee", 6],
      ["flareon", 7],
      ["gengar", 8]
    ];

    const records: MatchupRecord[] = [];
    let id = 1;
    for (const [opp, wins] of opponents) {
      for (let i = 0; i < 10; i++) {
        records.push(
          makeRecord(String(id++), "pikachu", opp, i < wins ? "win" : "loss")
        );
      }
    }

    const chart = buildMatchupChart(records);
    expect(chart.rows[0].cells.map((c) => [c.key, c.winRate, c.tier])).toEqual([
      ["abra", 0.1, "veryLow"],
      ["bulbasaur", 0.2, "low"],
      ["charmander", 0.4, "belowAverage"],
      ["ditto", 0.5, "average"],
      ["eevee", 0.6, "aboveAverage"],
      ["flareon", 0.7, "high"],
      ["gengar", 0.8, "veryHigh"]
    ]);
  });
});
