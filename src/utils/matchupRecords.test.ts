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

  it("groups normalized deck archetypes, sorts alphabetically, and computes win rates, totals, and deck filters", () => {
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

    expect(chart.columns).toMatchObject([
      {
        label: "Charizard + Pidgeot",
        deckFilter: {
          userPrimary: "",
          userSecondary: "",
          opponentPrimary: "charizard",
          opponentSecondary: "pidgeot"
        }
      },
      {
        label: "Gardevoir",
        deckFilter: {
          userPrimary: "",
          userSecondary: "",
          opponentPrimary: "gardevoir",
          opponentSecondary: ""
        }
      }
    ]);

    expect(chart.rows.map((r) => r.label)).toEqual([
      "Dragapult",
      "Raging Bolt + Ogerpon"
    ]);

    const [dragapult, bolt] = chart.rows;
    expect(dragapult).toMatchObject({
      totals: { wins: 1, losses: 0, ties: 0 },
      deckFilter: {
        userPrimary: "dragapult",
        userSecondary: "",
        opponentPrimary: "",
        opponentSecondary: ""
      }
    });

    // Dragapult vs Charizard + Pidgeot: no games played
    expect(dragapult.cells[0]).toMatchObject({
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

    // Dragapult vs Gardevoir: 1-0-0 -> 1.00
    expect(dragapult.cells[1]).toMatchObject({
      winRate: 1,
      tier: "veryHigh",
      counts: { wins: 1, losses: 0, ties: 0 }
    });

    // Raging Bolt + Ogerpon: 1-1-1 vs Charizard + Pidgeot (0.33) + 1-0-0 vs Gardevoir (1.00)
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

  it("distinguishes 0% win rate from noData and applies inclusive tier boundaries", () => {
    // 20 games per opponent hits exact 5% increments (0%, 15%, 20%, 45%, 80%).
    const cases = [
      { opponent: "abra", wins: 0, expectedRate: 0, expectedTier: "veryLow" },
      {
        opponent: "bulbasaur",
        wins: 3,
        expectedRate: 0.15,
        expectedTier: "veryLow"
      },
      {
        opponent: "charmander",
        wins: 4,
        expectedRate: 0.2,
        expectedTier: "low"
      },
      {
        opponent: "eevee",
        wins: 9,
        expectedRate: 0.45,
        expectedTier: "average"
      },
      {
        opponent: "mew",
        wins: 16,
        expectedRate: 0.8,
        expectedTier: "veryHigh"
      }
    ];

    const records: MatchupRecord[] = [];
    let id = 1;
    for (const { opponent, wins } of cases) {
      for (let i = 0; i < 20; i++) {
        records.push(
          makeRecord(
            String(id++),
            "pikachu",
            opponent,
            i < wins ? "win" : "loss"
          )
        );
      }
    }

    const chart = buildMatchupChart(records);
    expect(
      chart.rows[0].cells.map((cell) => ({
        rate: cell.winRate,
        tier: cell.tier
      }))
    ).toEqual(
      cases.map(({ expectedRate, expectedTier }) => ({
        rate: expectedRate,
        tier: expectedTier
      }))
    );
  });
});

describe("validateMatchupRecordDraft", () => {
  it("normalizes slugs, uppercases latestSet, and trims empty optional fields", () => {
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
  });

  it("rejects missing required fields, invalid Pokemon, and format without latestSet", () => {
    const base = {
      userPrimaryPokemon: "dragapult",
      userSecondaryPokemon: "",
      opponentPrimaryPokemon: "charizard",
      opponentSecondaryPokemon: "",
      result: "win" as const,
      format: "",
      latestSet: "",
      notes: ""
    };

    expect(
      validateMatchupRecordDraft({ ...base, userPrimaryPokemon: "" })
    ).toMatchObject({ ok: false });
    expect(
      validateMatchupRecordDraft({
        ...base,
        userSecondaryPokemon: "not-a-pokemon"
      })
    ).toMatchObject({ ok: false });
    expect(validateMatchupRecordDraft({ ...base, result: "" })).toMatchObject({
      ok: false
    });
    expect(
      validateMatchupRecordDraft({ ...base, format: "H-on", latestSet: "" })
    ).toEqual({
      ok: false,
      error: "Please select latest set when format is selected"
    });
  });
});
