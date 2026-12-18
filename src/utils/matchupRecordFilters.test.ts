import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildMatchupFilterSearchParams,
  EMPTY_MATCHUP_FILTERS,
  filterMatchupRecords,
  hasAnyDeckFilter,
  hasAnyMatchupFilter,
  isDeckFilterEqual,
  normalizeDateFilterValue,
  normalizePokemonFilterValue,
  parseMatchupFiltersFromSearchParams
} from "./matchupRecordFilters";
import type { MatchupRecord } from "./matchupRecords";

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
    assert.equal(normalizePokemonFilterValue("Charizard"), "charizard");
    assert.equal(normalizePokemonFilterValue("  nidoran-f  "), "nidoran-f");
    assert.equal(normalizePokemonFilterValue("Nidoran♀"), "nidoran-f");
    assert.equal(normalizePokemonFilterValue("not-a-pokemon"), "");
    assert.equal(normalizePokemonFilterValue(null), "");
  });

  it("validates strict YYYY-MM-DD calendar dates and rejects invalid dates", () => {
    assert.equal(normalizeDateFilterValue("2026-08-15"), "2026-08-15");
    assert.equal(normalizeDateFilterValue("2026-02-30"), "");
    assert.equal(normalizeDateFilterValue("2026-13-01"), "");
    assert.equal(normalizeDateFilterValue("08/15/2026"), "");
    assert.equal(normalizeDateFilterValue("not-a-date"), "");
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

    assert.deepEqual(parseMatchupFiltersFromSearchParams(params), {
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

    assert.equal(next.get("utm_source"), "bookmark");
    assert.equal(next.get("userPrimary"), null);
    assert.equal(next.get("userSecondary"), "dusknoir");
    assert.equal(next.get("set"), "PBL");
    assert.equal(next.get("format"), null);
  });

  it("filters records by deck, format, set, and date range", () => {
    const byDeck = filterMatchupRecords(SAMPLE_RECORDS, {
      ...EMPTY_MATCHUP_FILTERS,
      userPrimary: "dragapult",
      opponentSecondary: "pidgeot"
    });
    assert.deepEqual(
      byDeck.map((r) => r.id),
      ["1"]
    );

    const bySet = filterMatchupRecords(SAMPLE_RECORDS, {
      ...EMPTY_MATCHUP_FILTERS,
      set: "cri"
    });
    assert.deepEqual(
      bySet.map((r) => r.id),
      ["2"]
    );

    const byDate = filterMatchupRecords(SAMPLE_RECORDS, {
      ...EMPTY_MATCHUP_FILTERS,
      from: "2026-08-15",
      to: "2026-08-25"
    });
    assert.deepEqual(
      byDate.map((r) => r.id),
      ["2"]
    );
  });

  it("detects active filters and matches deck filters without false positives on empty targets", () => {
    assert.equal(hasAnyMatchupFilter(EMPTY_MATCHUP_FILTERS), false);
    assert.equal(hasAnyDeckFilter(EMPTY_MATCHUP_FILTERS), false);
    assert.equal(
      hasAnyMatchupFilter({ ...EMPTY_MATCHUP_FILTERS, set: "PBL" }),
      true
    );
    assert.equal(
      isDeckFilterEqual(EMPTY_MATCHUP_FILTERS, EMPTY_MATCHUP_FILTERS),
      false
    );
    assert.equal(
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
      ),
      true
    );
  });
});
