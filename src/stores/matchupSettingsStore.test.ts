import { describe, expect, it, vi } from "vitest";

import {
  createMatchupSettingsStore,
  DEFAULT_MATCHUP_SETTINGS,
  MATCHUP_SETTINGS_STORAGE_KEY,
  updateRecentPokemonSettings
} from "@/stores/matchupSettingsStore";
import { createMemoryStorage } from "@/stores/reactiveStorage";

describe("matchupSettingsStore", () => {
  it("normalizes stored settings on read without writing back to storage", () => {
    const storage = createMemoryStorage({
      [MATCHUP_SETTINGS_STORAGE_KEY]: JSON.stringify({
        defaultFormat: " H-on ",
        defaultSet: " pbl ",
        recentUserPrimary: [
          " Dragapult ",
          "dragapult",
          "Charizard",
          "gardevoir",
          "gholdengo",
          "raging-bolt",
          "miraidon"
        ]
      })
    });
    const setItemSpy = vi.spyOn(storage, "setItem");

    const store = createMatchupSettingsStore({ storage });
    const snapshot = store.getSnapshot();

    expect(snapshot).toEqual({
      defaultFormat: "H-on",
      defaultSet: "PBL",
      recentUserPrimary: [
        "dragapult",
        "charizard",
        "gardevoir",
        "gholdengo",
        "raging-bolt"
      ],
      recentUserSecondary: [],
      recentOpponentPrimary: [],
      recentOpponentSecondary: []
    });
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it("persists normalized settings, notifies subscribers, and rolls back on remote failure", async () => {
    const storage = createMemoryStorage();
    const store = createMatchupSettingsStore({ storage });
    const listener = vi.fn();
    store.subscribe(listener);

    const saved = await store.save({
      ...DEFAULT_MATCHUP_SETTINGS,
      defaultFormat: "H-on",
      defaultSet: "cri"
    });
    expect(saved.defaultSet).toBe("CRI");
    expect(store.getSnapshot().defaultSet).toBe("CRI");
    expect(listener).toHaveBeenCalledTimes(1);

    await expect(
      store.save(
        {
          ...saved,
          defaultSet: "PBL"
        },
        {
          upsert: vi.fn().mockRejectedValue(new Error("Remote failed"))
        }
      )
    ).rejects.toThrow("Remote failed");

    expect(store.getSnapshot().defaultSet).toBe("CRI");
  });

  it("prepends unique recent Pokémon selections up to 5 entries", () => {
    const next = updateRecentPokemonSettings(
      {
        ...DEFAULT_MATCHUP_SETTINGS,
        recentUserPrimary: [
          "charizard",
          "dragapult",
          "gardevoir",
          "lugia",
          "pidgeot"
        ]
      },
      {
        userPrimary: " Dragapult ",
        opponentPrimary: "Gholdengo"
      }
    );

    expect(next.recentUserPrimary).toEqual([
      "dragapult",
      "charizard",
      "gardevoir",
      "lugia",
      "pidgeot"
    ]);
    expect(next.recentOpponentPrimary).toEqual(["gholdengo"]);
  });

  it("clears defaultFormat and defaultSet while preserving recent Pokémon slots", async () => {
    const storage = createMemoryStorage();
    const store = createMatchupSettingsStore({ storage });
    const upsert = vi.fn().mockResolvedValue(undefined);

    await store.save({
      defaultFormat: "H-on",
      defaultSet: "PBL",
      recentUserPrimary: ["dragapult"],
      recentUserSecondary: ["dusknoir"],
      recentOpponentPrimary: ["charizard"],
      recentOpponentSecondary: []
    });

    const cleared = await store.save(
      {
        ...store.getSnapshot(),
        defaultFormat: undefined,
        defaultSet: undefined
      },
      { upsert }
    );

    expect(cleared).toEqual({
      defaultFormat: undefined,
      defaultSet: undefined,
      recentUserPrimary: ["dragapult"],
      recentUserSecondary: ["dusknoir"],
      recentOpponentPrimary: ["charizard"],
      recentOpponentSecondary: []
    });
    expect(store.getSnapshot().defaultFormat).toBeUndefined();
    expect(store.getSnapshot().defaultSet).toBeUndefined();
    expect(upsert).toHaveBeenCalledWith(cleared);
  });
});
