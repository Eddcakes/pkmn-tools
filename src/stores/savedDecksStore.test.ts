import { describe, expect, it, vi } from "vitest";

import { createMemoryStorage } from "@/stores/reactiveStorage";
import {
  createSavedDecksStore,
  normalizeSavedDecks,
  SAVED_DECKS_STORAGE_KEY,
  type SavedDeck,
  type SavedDeckRemoteAdapter,
  validateSavedDeckDraft
} from "@/stores/savedDecksStore";

describe("savedDecksStore", () => {
  it("normalizes stored decks on read without writing to storage and sorts newest first", () => {
    const storage = createMemoryStorage({
      [SAVED_DECKS_STORAGE_KEY]: JSON.stringify([
        {
          id: "older",
          label: "Zard",
          deckList: "4 Charmander SVI 4",
          primaryPokemon: " Charizard ",
          secondaryPokemon: " Pidgeot ",
          createdAt: "2026-08-01T00:00:00.000Z",
          updatedAt: "2026-08-01T00:00:00.000Z"
        },
        {
          id: "newer",
          label: "Pult",
          deckList: "4 Dreepy TWM 128",
          primaryPokemon: "dragapult",
          createdAt: "2026-08-05T00:00:00.000Z",
          updatedAt: "2026-08-05T00:00:00.000Z"
        }
      ])
    });
    const setItemSpy = vi.spyOn(storage, "setItem");

    const store = createSavedDecksStore({ storage });
    const decks = store.getSnapshot();

    expect(decks.map((d) => d.id)).toEqual(["newer", "older"]);
    expect(decks[1]).toMatchObject({
      primaryPokemon: "charizard",
      secondaryPokemon: "pidgeot"
    });
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it("normalizes and sorts remote decks identically via normalizeSavedDecks", () => {
    const normalized = normalizeSavedDecks([
      {
        id: "older",
        label: "Zard",
        deckList: "4 Charmander SVI 4",
        primaryPokemon: " Charizard ",
        secondaryPokemon: " Pidgeot ",
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-01T00:00:00.000Z"
      },
      {
        id: "newer",
        label: "Pult",
        deckList: "4 Dreepy TWM 128",
        primaryPokemon: " Dragapult ",
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-10T00:00:00.000Z"
      }
    ]);

    expect(normalized.map((d) => d.id)).toEqual(["newer", "older"]);
    expect(normalized[0]?.primaryPokemon).toBe("dragapult");
    expect(normalized[1]?.secondaryPokemon).toBe("pidgeot");
  });

  it("supports creating, editing Convex-only decks via upsert, clearing secondaryPokemon, and rolling back on failure", async () => {
    const storage = createMemoryStorage();
    const store = createSavedDecksStore({
      storage,
      now: () => "2026-08-10T10:00:00.000Z",
      generateId: () => "deck-1"
    });

    const listener = vi.fn();
    store.subscribe(listener);

    const remote: SavedDeckRemoteAdapter = {
      upsert: vi.fn().mockResolvedValue(undefined),
      remove: vi.fn().mockResolvedValue(undefined)
    };

    const created = await store.create(
      {
        label: " Dragapult List ",
        deckList: " 4 Dreepy TWM 128 ",
        primaryPokemon: " dragapult ",
        secondaryPokemon: " dusknoir "
      },
      remote
    );

    expect(created).toMatchObject({
      id: "deck-1",
      label: "Dragapult List",
      deckList: "4 Dreepy TWM 128",
      primaryPokemon: "dragapult",
      secondaryPokemon: "dusknoir"
    });
    expect(remote.upsert).toHaveBeenCalledWith(created);
    expect(listener).toHaveBeenCalledTimes(1);

    const convexOnlyDeck: SavedDeck = {
      id: "remote-deck-2",
      label: "Old Name",
      deckList: "4 Ralts SVI 84",
      primaryPokemon: "gardevoir",
      secondaryPokemon: "munkidori",
      createdAt: "2026-08-01T00:00:00.000Z",
      updatedAt: "2026-08-01T00:00:00.000Z"
    };

    const updated = await store.update(
      "remote-deck-2",
      {
        label: "Pure Gardevoir",
        deckList: "4 Ralts SVI 84",
        primaryPokemon: "gardevoir",
        secondaryPokemon: null
      },
      remote,
      convexOnlyDeck
    );

    expect(updated).toEqual({
      id: "remote-deck-2",
      label: "Pure Gardevoir",
      deckList: "4 Ralts SVI 84",
      primaryPokemon: "gardevoir",
      createdAt: "2026-08-01T00:00:00.000Z",
      updatedAt: "2026-08-10T10:00:00.000Z"
    });
    expect(updated && "secondaryPokemon" in updated).toBe(false);
    expect(remote.upsert).toHaveBeenLastCalledWith(updated);

    const failingRemote: SavedDeckRemoteAdapter = {
      upsert: vi.fn().mockRejectedValue(new Error("Boom")),
      remove: vi.fn().mockRejectedValue(new Error("Boom"))
    };

    await expect(
      store.update(
        "remote-deck-2",
        {
          label: "Will Roll Back",
          deckList: "4 Ralts SVI 84"
        },
        failingRemote,
        updated ?? undefined
      )
    ).rejects.toThrow("Boom");
    expect(
      store.getSnapshot().find((d) => d.id === "remote-deck-2")?.label
    ).toBe("Pure Gardevoir");

    await expect(store.remove("deck-1", failingRemote)).rejects.toThrow("Boom");
    expect(store.getSnapshot().some((d) => d.id === "deck-1")).toBe(true);
  });

  it("prefers the authoritative Convex deck over a stale localStorage copy during update", async () => {
    const storage = createMemoryStorage({
      [SAVED_DECKS_STORAGE_KEY]: JSON.stringify([
        {
          id: "deck-shared",
          label: "Stale Local Label",
          deckList: "4 Charmander SVI 4",
          primaryPokemon: "charizard",
          secondaryPokemon: "pidgeot",
          createdAt: "2026-08-01T00:00:00.000Z",
          updatedAt: "2026-08-01T00:00:00.000Z"
        }
      ])
    });
    const store = createSavedDecksStore({
      storage,
      now: () => "2026-08-15T10:00:00.000Z"
    });

    const liveConvexDeck: SavedDeck = {
      id: "deck-shared",
      label: "Fresh Convex Label",
      deckList: "4 Charmander SVI 4",
      primaryPokemon: "charizard",
      secondaryPokemon: "dusknoir",
      createdAt: "2026-08-02T00:00:00.000Z",
      updatedAt: "2026-08-10T00:00:00.000Z"
    };

    const remote: SavedDeckRemoteAdapter = {
      upsert: vi.fn().mockResolvedValue(undefined),
      remove: vi.fn()
    };

    const updated = await store.update(
      "deck-shared",
      {
        label: "Updated Label",
        deckList: "4 Charmander SVI 4"
      },
      remote,
      liveConvexDeck
    );

    expect(updated).toEqual({
      id: "deck-shared",
      label: "Updated Label",
      deckList: "4 Charmander SVI 4",
      primaryPokemon: "charizard",
      secondaryPokemon: "dusknoir",
      createdAt: "2026-08-02T00:00:00.000Z",
      updatedAt: "2026-08-15T10:00:00.000Z"
    });
    expect(remote.upsert).toHaveBeenCalledWith(updated);
    expect(store.getSnapshot()[0]?.secondaryPokemon).toBe("dusknoir");
  });

  it("validates and normalizes Saved Deck drafts", () => {
    expect(
      validateSavedDeckDraft({
        label: "  ",
        deckList: "4 Dreepy TWM 128",
        primaryPokemon: "dragapult",
        secondaryPokemon: ""
      })
    ).toEqual({
      ok: false,
      error: "Please enter a label for the deck"
    });

    expect(
      validateSavedDeckDraft({
        label: "Pult Noir",
        deckList: "  ",
        primaryPokemon: "dragapult",
        secondaryPokemon: ""
      })
    ).toEqual({
      ok: false,
      error: "Please enter a deck list"
    });

    expect(
      validateSavedDeckDraft({
        label: "Pult Noir",
        deckList: "4 Dreepy TWM 128",
        primaryPokemon: "",
        secondaryPokemon: "dusknoir"
      })
    ).toEqual({
      ok: false,
      error: "Please select a deck primary Pokemon"
    });

    expect(
      validateSavedDeckDraft({
        label: " Pult Noir ",
        deckList: " 4 Dreepy TWM 128 ",
        primaryPokemon: "Dragapult",
        secondaryPokemon: "Dusknoir"
      })
    ).toEqual({
      ok: true,
      data: {
        label: "Pult Noir",
        deckList: "4 Dreepy TWM 128",
        primaryPokemon: "dragapult",
        secondaryPokemon: "dusknoir"
      }
    });
  });
});
