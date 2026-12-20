import { describe, expect, it, vi } from "vitest";

import { runLoginSync } from "@/stores/loginSync";
import { createMatchupRecordsStore } from "@/stores/matchupRecordsStore";
import { createMatchupSettingsStore } from "@/stores/matchupSettingsStore";
import { createMemoryStorage } from "@/stores/reactiveStorage";
import { createSavedDecksStore } from "@/stores/savedDecksStore";

describe("runLoginSync", () => {
  it("syncs all three stores and notifies every store subscriber", async () => {
    const storage = createMemoryStorage();
    const recordsStore = createMatchupRecordsStore({ storage });
    const settingsStore = createMatchupSettingsStore({ storage });
    const decksStore = createSavedDecksStore({ storage });

    const recordsListener = vi.fn();
    const settingsListener = vi.fn();
    const decksListener = vi.fn();
    recordsStore.subscribe(recordsListener);
    settingsStore.subscribe(settingsListener);
    decksStore.subscribe(decksListener);

    const syncRemote = vi.fn().mockResolvedValue({
      decks: [
        {
          id: "d-1",
          label: "Gardevoir",
          deckList: "4 Ralts SVI 84",
          primaryPokemon: "gardevoir",
          createdAt: "2026-08-01T00:00:00.000Z",
          updatedAt: "2026-08-02T00:00:00.000Z"
        }
      ],
      records: [
        {
          id: "r-1",
          userPrimaryPokemon: "gardevoir",
          opponentPrimaryPokemon: "dragapult",
          result: "win" as const,
          createdAt: "2026-08-02T00:00:00.000Z"
        }
      ],
      settings: {
        defaultFormat: "H-on",
        defaultSet: "PBL",
        recentUserPrimary: ["gardevoir"]
      }
    });

    await runLoginSync({
      recordsStore,
      settingsStore,
      decksStore,
      syncRemote
    });

    expect(decksStore.getSnapshot()).toHaveLength(1);
    expect(recordsStore.getSnapshot()).toHaveLength(1);
    expect(settingsStore.getSnapshot()).toMatchObject({
      defaultFormat: "H-on",
      defaultSet: "PBL",
      recentUserPrimary: ["gardevoir"]
    });
    expect(recordsListener).toHaveBeenCalledTimes(1);
    expect(settingsListener).toHaveBeenCalledTimes(1);
    expect(decksListener).toHaveBeenCalledTimes(1);
  });

  it("preserves local recent Pokémon slots when remote settings omit them", async () => {
    const storage = createMemoryStorage();
    const recordsStore = createMatchupRecordsStore({ storage });
    const settingsStore = createMatchupSettingsStore({ storage });
    const decksStore = createSavedDecksStore({ storage });

    await settingsStore.save({
      defaultFormat: "G-on",
      defaultSet: "CRI",
      recentUserPrimary: ["dragapult"],
      recentUserSecondary: ["dusknoir"],
      recentOpponentPrimary: ["charizard"],
      recentOpponentSecondary: ["pidgeot"]
    });

    await runLoginSync({
      recordsStore,
      settingsStore,
      decksStore,
      syncRemote: vi.fn().mockResolvedValue({
        decks: [],
        records: [],
        settings: {
          defaultFormat: "H-on",
          defaultSet: "PBL"
        }
      })
    });

    expect(settingsStore.getSnapshot()).toEqual({
      defaultFormat: "H-on",
      defaultSet: "PBL",
      recentUserPrimary: ["dragapult"],
      recentUserSecondary: ["dusknoir"],
      recentOpponentPrimary: ["charizard"],
      recentOpponentSecondary: ["pidgeot"]
    });
  });
});
