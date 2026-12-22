import { describe, expect, it } from "vitest";

import {
  applyMatchupFilterChange,
  clearAllMatchupFilters,
  clearMatchupDeckFilters,
  filterMatchupRecords,
  isDeckFilterEqual,
  readMatchupFilterState,
  restoreStoredLatestSetFilter,
  toggleMatchupDeckFilter
} from "@/utils/matchupRecordFilters";
import type { MatchupRecord } from "@/utils/matchupRecords";

const SAMPLE_RECORDS: MatchupRecord[] = [
  {
    id: "1",
    userPrimaryPokemon: "dragapult",
    userSecondaryPokemon: "dusknoir",
    opponentPrimaryPokemon: "charizard",
    opponentSecondaryPokemon: "pidgeot",
    format: "H-on",
    latestSet: "PBL",
    result: "win",
    createdAt: "2026-08-10T14:30:00.000Z",
    updatedAt: "2026-08-10T14:30:00.000Z"
  },
  {
    id: "2",
    userPrimaryPokemon: "gardevoir",
    opponentPrimaryPokemon: "charizard",
    opponentSecondaryPokemon: "pidgeot",
    format: "G-on",
    latestSet: "CRI",
    result: "loss",
    createdAt: "2026-08-20T18:00:00.000Z",
    updatedAt: "2026-08-20T18:00:00.000Z"
  }
];

describe("matchupRecordFilters", () => {
  it("parses valid params, rejects invalid calendar/non-ISO dates, and preserves retired format/set values", () => {
    const state = readMatchupFilterState(
      new URLSearchParams({
        userPrimary: "Charizard",
        userSecondary: "invalid-mon",
        opponentPrimary: "pikachu",
        opponentSecondary: "",
        format: "H-on",
        set: "RETIRED_SET",
        from: "2026-08-01",
        to: "2026-02-30"
      })
    );

    expect(state).toEqual({
      filters: {
        userPrimary: "charizard",
        userSecondary: "",
        opponentPrimary: "pikachu",
        opponentSecondary: "",
        format: "H-on",
        set: "RETIRED_SET",
        from: "2026-08-01",
        to: ""
      },
      hasAnyFilter: true,
      hasAnyDeckFilter: true
    });

    for (const invalidDate of ["2026-13-01", "08/15/2026", "not-a-date"]) {
      expect(
        readMatchupFilterState(new URLSearchParams({ from: invalidDate }))
          .filters.from
      ).toBe("");
    }

    expect(readMatchupFilterState(new URLSearchParams())).toMatchObject({
      hasAnyFilter: false,
      hasAnyDeckFilter: false
    });
  });

  it("persists latestSet changes, clears all filters, and preserves unrelated URL params", () => {
    const initial = new URLSearchParams({ utm_source: "bookmark" });

    const setTransition = applyMatchupFilterChange(initial, "set", " PBL ");
    expect(setTransition.history).toBe("replace");
    expect(setTransition.storedLatestSet).toBe("PBL");
    expect(setTransition.nextParams.get("set")).toBe("PBL");
    expect(setTransition.nextParams.get("utm_source")).toBe("bookmark");

    const clearedSet = applyMatchupFilterChange(
      setTransition.nextParams,
      "set",
      ""
    );
    expect(clearedSet.storedLatestSet).toBe("");
    expect(clearedSet.nextParams.get("set")).toBeNull();
    expect(clearedSet.nextParams.get("utm_source")).toBe("bookmark");

    const clearedAll = clearAllMatchupFilters(setTransition.nextParams);
    expect(clearedAll.storedLatestSet).toBe("");
    expect(clearedAll.nextParams.get("set")).toBeNull();
    expect(clearedAll.nextParams.get("utm_source")).toBe("bookmark");
  });

  it("restores stored latestSet with replace history only when URL params are empty", () => {
    const restored = restoreStoredLatestSetFilter(
      new URLSearchParams(),
      " PBL "
    );
    expect(restored?.history).toBe("replace");
    expect(restored?.nextParams.get("set")).toBe("PBL");

    // Non-empty URL skips restore so explicit links / bookmarks are not clobbered.
    expect(
      restoreStoredLatestSetFilter(
        new URLSearchParams({ format: "H-on" }),
        "PBL"
      )
    ).toBeNull();
  });

  it("toggles chart deck filters with push history and ignores invalid decks", () => {
    const base = new URLSearchParams({ set: "PBL" });
    const deck = {
      userPrimary: "Dragapult",
      userSecondary: "Dusknoir",
      opponentPrimary: "Charizard",
      opponentSecondary: ""
    };

    const activated = toggleMatchupDeckFilter(base, deck);
    expect(activated.activated).toBe(true);
    expect(activated.history).toBe("push");
    expect(activated.nextParams.get("userPrimary")).toBe("dragapult");
    expect(activated.nextParams.get("set")).toBe("PBL");

    const deactivated = toggleMatchupDeckFilter(activated.nextParams, deck);
    expect(deactivated.activated).toBe(false);
    expect(deactivated.history).toBe("push");
    expect(deactivated.nextParams.get("userPrimary")).toBeNull();
    expect(deactivated.nextParams.get("set")).toBe("PBL");

    const invalidToggle = toggleMatchupDeckFilter(activated.nextParams, {
      userPrimary: "not-a-pokemon",
      userSecondary: "",
      opponentPrimary: "",
      opponentSecondary: ""
    });
    expect(invalidToggle.activated).toBe(false);
    expect(invalidToggle.nextParams.get("userPrimary")).toBeNull();
    expect(invalidToggle.nextParams.get("set")).toBe("PBL");
  });

  it("clears deck filters with replace history while keeping non-deck params", () => {
    const active = new URLSearchParams({
      userPrimary: "dragapult",
      opponentPrimary: "charizard",
      set: "PBL"
    });

    const clearedDeck = clearMatchupDeckFilters(active);
    expect(clearedDeck.history).toBe("replace");
    expect(clearedDeck.nextParams.get("userPrimary")).toBeNull();
    expect(clearedDeck.nextParams.get("opponentPrimary")).toBeNull();
    expect(clearedDeck.nextParams.get("set")).toBe("PBL");
  });

  it("filters records by deck, set, and date range", () => {
    const byDeck = filterMatchupRecords(
      SAMPLE_RECORDS,
      readMatchupFilterState(
        new URLSearchParams({
          userPrimary: "dragapult",
          opponentSecondary: "pidgeot"
        })
      ).filters
    );
    expect(byDeck.map((r) => r.id)).toEqual(["1"]);

    const bySet = filterMatchupRecords(
      SAMPLE_RECORDS,
      readMatchupFilterState(new URLSearchParams({ set: "cri" })).filters
    );
    expect(bySet.map((r) => r.id)).toEqual(["2"]);

    const byDate = filterMatchupRecords(
      SAMPLE_RECORDS,
      readMatchupFilterState(
        new URLSearchParams({ from: "2026-08-15", to: "2026-08-25" })
      ).filters
    );
    expect(byDate.map((r) => r.id)).toEqual(["2"]);
  });

  it("matches deck filters case-insensitively and treats empty filters as never equal", () => {
    const empty = {
      userPrimary: "",
      userSecondary: "",
      opponentPrimary: "",
      opponentSecondary: ""
    };
    expect(isDeckFilterEqual(empty, empty)).toBe(false);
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
