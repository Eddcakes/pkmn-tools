import { describe, expect, it } from "vitest";

import { normalizePokemonFilterValue } from "@/utils/matchupDeck";
import {
  buildMatchupFilterSearchParams,
  EMPTY_MATCHUP_FILTERS,
  filterMatchupRecords,
  hasAnyDeckFilter,
  hasAnyMatchupFilter,
  isDeckFilterEqual,
  normalizeDateFilterValue,
  parseMatchupFiltersFromSearchParams
} from "@/utils/matchupRecordFilters";
import type { MatchupRecord } from "@/utils/matchupRecords";

const SAMPLE_RECORDS: MatchupRecord[] = [
  {
    id: "1",
    userArchetype: "dragapult + dusknoir",
    opponentArchetype: "charizard + pidgeot",
    userPrimaryPokemon: "dragapult",
    userSecondaryPokemon: "dusknoir",
    opponentPrimaryPokemon: "charizard",
    opponentSecondaryPokemon: "pidgeot",
    format: "H-on",
    latestSet: "PBL",
    result: "win",
    createdAt: "2026-08-10T14:30:00.000Z"
  },
  {
    id: "2",
    userArchetype: "gardevoir",
    opponentArchetype: "charizard + pidgeot",
    userPrimaryPokemon: "gardevoir",
    userSecondaryPokemon: "",
    opponentPrimaryPokemon: "charizard",
    opponentSecondaryPokemon: "pidgeot",
    format: "G-on",
    latestSet: "CRI",
    result: "loss",
    createdAt: "2026-08-20T18:00:00.000Z"
  }
];

describe("matchupRecordFilters", () => {
  it("normalizes valid Pokémon slugs and labels case-insensitively and ignores invalid values", () => {
    expect(normalizePokemonFilterValue("Charizard")).toBe("charizard");
    expect(normalizePokemonFilterValue("  nidoran-f  ")).toBe("nidoran-f");
    expect(normalizePokemonFilterValue("Nidoran♀")).toBe("nidoran-f");
    expect(normalizePokemonFilterValue("not-a-pokemon")).toBe("");
    expect(normalizePokemonFilterValue(null)).toBe("");
  });

  it("validates strict YYYY-MM-DD calendar dates and rejects invalid dates", () => {
    expect(normalizeDateFilterValue("2026-08-15")).toBe("2026-08-15");
    expect(normalizeDateFilterValue("2026-02-30")).toBe("");
    expect(normalizeDateFilterValue("2026-13-01")).toBe("");
    expect(normalizeDateFilterValue("08/15/2026")).toBe("");
    expect(normalizeDateFilterValue("not-a-date")).toBe("");
  });

  it("parses valid params and accepts arbitrary non-empty format/set values", () => {
    const params = new URLSearchParams({
      userPrimary: "Charizard",
      userSecondary: "invalid-mon",
      opponentPrimary: "pikachu",
      opponentSecondary: "",
      format: "H-on",
      set: "RETIRED_SET",
      from: "2026-08-01",
      to: "2026-02-31"
    });

    expect(parseMatchupFiltersFromSearchParams(params)).toEqual({
      userPrimary: "charizard",
      userSecondary: "",
      opponentPrimary: "pikachu",
      opponentSecondary: "",
      format: "H-on",
      set: "RETIRED_SET",
      from: "2026-08-01",
      to: ""
    });
  });

  it("builds search params omitting empty values while preserving unrelated params", () => {
    const existing = new URLSearchParams({
      utm_source: "bookmark",
      userPrimary: "pikachu",
      set: "CRI"
    });

    const next = buildMatchupFilterSearchParams(existing, {
      ...EMPTY_MATCHUP_FILTERS,
      userSecondary: "Dusknoir",
      set: "PBL"
    });

    expect(next.get("utm_source")).toBe("bookmark");
    expect(next.get("userPrimary")).toBeNull();
    expect(next.get("userSecondary")).toBe("dusknoir");
    expect(next.get("set")).toBe("PBL");
    expect(next.get("format")).toBeNull();
  });

  it("filters records by deck, format, set, and date range", () => {
    const byDeck = filterMatchupRecords(SAMPLE_RECORDS, {
      ...EMPTY_MATCHUP_FILTERS,
      userPrimary: "dragapult",
      opponentSecondary: "pidgeot"
    });
    expect(byDeck.map((r) => r.id)).toEqual(["1"]);

    const bySet = filterMatchupRecords(SAMPLE_RECORDS, {
      ...EMPTY_MATCHUP_FILTERS,
      set: "cri"
    });
    expect(bySet.map((r) => r.id)).toEqual(["2"]);

    const byDate = filterMatchupRecords(SAMPLE_RECORDS, {
      ...EMPTY_MATCHUP_FILTERS,
      from: "2026-08-15",
      to: "2026-08-25"
    });
    expect(byDate.map((r) => r.id)).toEqual(["2"]);
  });

  it("detects active filters and matches deck filters without false positives on empty targets", () => {
    expect(hasAnyMatchupFilter(EMPTY_MATCHUP_FILTERS)).toBe(false);
    expect(hasAnyDeckFilter(EMPTY_MATCHUP_FILTERS)).toBe(false);
    expect(hasAnyMatchupFilter({ ...EMPTY_MATCHUP_FILTERS, set: "PBL" })).toBe(
      true
    );
    expect(
      isDeckFilterEqual(EMPTY_MATCHUP_FILTERS, EMPTY_MATCHUP_FILTERS)
    ).toBe(false);
    expect(
      isDeckFilterEqual(
        {
          userPrimary: "dragapult",
          userSecondary: "dusknoir",
          opponentPrimary: "charizard",
          opponentSecondary: ""
        },
        {
          userPrimary: "Dragapult",
          userSecondary: "Dusknoir",
          opponentPrimary: "Charizard",
          opponentSecondary: ""
        }
      )
    ).toBe(true);
  });
});
