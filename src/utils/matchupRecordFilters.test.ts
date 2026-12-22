import { describe, expect, it } from "vitest";

import { createMemoryStorage } from "@/stores/reactiveStorage";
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
    userSecondaryPokemon: "",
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
  it("parses valid params, rejects invalid calendar dates, and preserves retired format/set values", () => {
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

    expect(readMatchupFilterState(new URLSearchParams())).toMatchObject({
      hasAnyFilter: false,
      hasAnyDeckFilter: false
    });
  });

  it("persists latestSet on change, restores only when URL has no params, and clears storage on clearAll", () => {
    const storage = createMemoryStorage();
    const initial = new URLSearchParams({ utm_source: "bookmark" });

    const setTransition = applyMatchupFilterChange(
      initial,
      "set",
      " PBL ",
      undefined,
      storage
    );
    expect(setTransition.history).toBe("replace");
    expect(setTransition.nextParams.get("set")).toBe("PBL");
    expect(setTransition.nextParams.get("utm_source")).toBe("bookmark");

    // Empty URL restores persisted latestSet with replace (no Back-button loop)
    const restored = restoreStoredLatestSetFilter(
      new URLSearchParams(),
      storage
    );
    expect(restored?.history).toBe("replace");
    expect(restored?.nextParams.get("set")).toBe("PBL");

    // Non-empty URL skips restore so explicit links / bookmarks are not clobbered
    expect(
      restoreStoredLatestSetFilter(
        new URLSearchParams({ format: "H-on" }),
        storage
      )
    ).toBeNull();

    // Clearing all wipes filter params and stored latestSet while keeping unrelated params
    const cleared = clearAllMatchupFilters(
      setTransition.nextParams,
      undefined,
      storage
    );
    expect(cleared.nextParams.get("set")).toBeNull();
    expect(cleared.nextParams.get("utm_source")).toBe("bookmark");
    expect(
      restoreStoredLatestSetFilter(new URLSearchParams(), storage)
    ).toBeNull();
  });

  it("toggles chart deck filters with push history and clears deck filters without touching meta filters", () => {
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

    // Toggling the same deck again clears deck filters and preserves set
    const deactivated = toggleMatchupDeckFilter(activated.nextParams, deck);
    expect(deactivated.activated).toBe(false);
    expect(deactivated.history).toBe("push");
    expect(deactivated.nextParams.get("userPrimary")).toBeNull();
    expect(deactivated.nextParams.get("set")).toBe("PBL");

    // Explicit clearDeckFilters defaults to replace history
    const clearedDeck = clearMatchupDeckFilters(activated.nextParams);
    expect(clearedDeck.history).toBe("replace");
    expect(clearedDeck.nextParams.get("userPrimary")).toBeNull();
    expect(clearedDeck.nextParams.get("set")).toBe("PBL");
  });

  it("filters records by deck, set, and date range and matches deck equality without empty false positives", () => {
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
