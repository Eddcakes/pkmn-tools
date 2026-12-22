import { describe, expect, it } from "vitest";

import {
  buildMatchupChart,
  type MatchupRecord,
  type MatchupResult,
  validateMatchupRecordDraft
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

  it("assigns every WinRateTier boundary accurately including 0.00 and half-step edges", () => {
    // 100 games per opponent hits exact 2-decimal boundary values
    const cases: Array<[string, number, number, string]> = [
      ["abra", 0, 0, "veryLow"],
      ["bulbasaur", 19, 0.19, "veryLow"],
      ["charmander", 20, 0.2, "low"],
      ["ditto", 34, 0.34, "low"],
      ["eevee", 35, 0.35, "belowAverage"],
      ["flareon", 44, 0.44, "belowAverage"],
      ["gengar", 45, 0.45, "average"],
      ["haunter", 54, 0.54, "average"],
      ["ivysaur", 55, 0.55, "aboveAverage"],
      ["jolteon", 64, 0.64, "aboveAverage"],
      ["kadabra", 65, 0.65, "high"],
      ["lapras", 79, 0.79, "high"],
      ["mew", 80, 0.8, "veryHigh"]
    ];

    const records: MatchupRecord[] = [];
    let id = 1;
    for (const [opp, wins] of cases) {
      for (let i = 0; i < 100; i++) {
        records.push(
          makeRecord(String(id++), "pikachu", opp, i < wins ? "win" : "loss")
        );
      }
    }

    const chart = buildMatchupChart(records);
    expect(chart.rows[0].cells.map((c) => [c.key, c.winRate, c.tier])).toEqual(
      cases.map(([opp, , expectedRate, expectedTier]) => [
        opp,
        expectedRate,
        expectedTier
      ])
    );
  });
});

describe("validateMatchupRecordDraft", () => {
  it("normalizes slugs, uppercases latestSet, and requires latestSet when format is selected", () => {
    expect(
      validateMatchupRecordDraft({
        userPrimaryPokemon: "Raging Bolt",
        userSecondaryPokemon: "",
        opponentPrimaryPokemon: "Charizard",
        opponentSecondaryPokemon: "",
        result: "win",
        format: " H-on ",
        latestSet: " pbl ",
        notes: "  "
      })
    ).toEqual({
      ok: true,
      data: {
        userPrimaryPokemon: "raging-bolt",
        userSecondaryPokemon: undefined,
        opponentPrimaryPokemon: "charizard",
        opponentSecondaryPokemon: undefined,
        result: "win",
        format: "H-on",
        latestSet: "PBL",
        notes: undefined
      }
    });

    expect(
      validateMatchupRecordDraft({
        userPrimaryPokemon: "dragapult",
        userSecondaryPokemon: "",
        opponentPrimaryPokemon: "charizard",
        opponentSecondaryPokemon: "",
        result: "win",
        format: "H-on",
        latestSet: "",
        notes: ""
      })
    ).toEqual({
      ok: false,
      error: "Please select latest set when format is selected"
    });
  });
});
