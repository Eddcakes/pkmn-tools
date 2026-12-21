import { describe, expect, it, vi } from "vitest";

import { createMemoryStorage } from "@/stores/reactiveStorage";
import {
  CLOUD_CACHE_DECKS_KEY,
  CLOUD_CACHE_RECORDS_KEY,
  CLOUD_CACHE_SETTINGS_KEY,
  createUserPersistence,
  DEFAULT_MATCHUP_SETTINGS,
  type GuestSyncPayload,
  MATCHUP_RECORDS_STORAGE_KEY,
  MATCHUP_SETTINGS_STORAGE_KEY,
  normalizeMatchupRecords,
  normalizeMatchupSettings,
  normalizeSavedDecks,
  SAVED_DECKS_STORAGE_KEY,
  updateRecentPokemonSettings,
  validateMatchupRecordDraft,
  validateSavedDeckDraft
} from "@/stores/userPersistence";

describe("userPersistence", () => {
  describe("matchup records", () => {
    it("creates, sorts newest-first, updates, clears optional fields, and removes guest records", () => {
      const storage = createMemoryStorage();
      const timestamps = [
        "2026-08-10T10:00:00.000Z",
        "2026-08-12T10:00:00.000Z",
        "2026-08-15T10:00:00.000Z"
      ];
      let nextId = 1;
      const persistence = createUserPersistence({
        storage,
        now: () => timestamps.shift() ?? "2026-08-20T00:00:00.000Z",
        generateId: () => `rec-${nextId++}`
      });

      const listener = vi.fn();
      const unsubscribe = persistence.records.subscribe(listener);

      const first = persistence.records.create({
        userPrimaryPokemon: "Raging Bolt",
        userSecondaryPokemon: "Ogerpon",
        opponentPrimaryPokemon: "Charizard",
        opponentSecondaryPokemon: "Pidgeot",
        format: " H-on ",
        latestSet: " PBL ",
        result: "win",
        notes: "  clean game  "
      });
      const second = persistence.records.create({
        userPrimaryPokemon: "dragapult",
        opponentPrimaryPokemon: "gardevoir",
        result: "loss"
      });

      expect(first).toEqual({
        id: "rec-1",
        userPrimaryPokemon: "raging-bolt",
        userSecondaryPokemon: "ogerpon",
        opponentPrimaryPokemon: "charizard",
        opponentSecondaryPokemon: "pidgeot",
        format: "H-on",
        latestSet: "PBL",
        result: "win",
        notes: "clean game",
        createdAt: "2026-08-10T10:00:00.000Z",
        updatedAt: "2026-08-10T10:00:00.000Z"
      });
      expect(persistence.records.getSnapshot().map((r) => r.id)).toEqual([
        second.id,
        first.id
      ]);
      expect(listener).toHaveBeenCalledTimes(2);

      const updated = persistence.records.update(first.id, {
        userSecondaryPokemon: undefined,
        notes: "   ",
        result: "tie"
      });
      expect(updated).toEqual({
        id: "rec-1",
        userPrimaryPokemon: "raging-bolt",
        opponentPrimaryPokemon: "charizard",
        opponentSecondaryPokemon: "pidgeot",
        format: "H-on",
        latestSet: "PBL",
        result: "tie",
        createdAt: "2026-08-10T10:00:00.000Z",
        updatedAt: "2026-08-15T10:00:00.000Z"
      });
      expect(
        persistence.records.update("missing", { result: "win" })
      ).toBeNull();

      expect(persistence.records.remove("missing")).toBe(false);
      expect(persistence.records.remove(first.id)).toBe(true);
      expect(persistence.records.getSnapshot().map((r) => r.id)).toEqual([
        second.id
      ]);

      unsubscribe();
    });

    it("builds signed-in payloads without mutating guest storage", () => {
      const storage = createMemoryStorage();
      const persistence = createUserPersistence({
        storage,
        now: () => "2026-09-01T12:00:00.000Z",
        generateId: () => "cloud-1"
      });

      const created = persistence.records.buildCreate({
        userPrimaryPokemon: "Charizard",
        opponentPrimaryPokemon: "Dragapult",
        format: "H-on",
        latestSet: "PBL",
        result: "win",
        notes: "initial"
      });
      const updated = persistence.records.buildUpdate(created, {
        userPrimaryPokemon: undefined,
        opponentPrimaryPokemon: "not-a-pokemon",
        result: undefined,
        notes: "prized energy"
      });

      expect(created.id).toBe("cloud-1");
      expect(updated.userPrimaryPokemon).toBe("charizard");
      expect(updated.opponentPrimaryPokemon).toBe("dragapult");
      expect(updated.format).toBe("H-on");
      expect(updated.latestSet).toBe("PBL");
      expect(updated.result).toBe("win");
      expect(updated.notes).toBe("prized energy");
      expect(storage.getItem(MATCHUP_RECORDS_STORAGE_KEY)).toBeNull();
      expect(persistence.records.getSnapshot()).toEqual([]);
    });

    it("normalizes stored records and falls back safely on corrupt JSON", () => {
      const normalized = normalizeMatchupRecords([
        {
          id: "older",
          userPrimaryPokemon: "Charizard",
          opponentPrimaryPokemon: "Pikachu",
          result: "win",
          createdAt: "2026-01-01T00:00:00.000Z"
        },
        {
          id: "invalid",
          userPrimaryPokemon: "not-a-pokemon",
          opponentPrimaryPokemon: "pikachu",
          result: "win",
          createdAt: "2026-01-02T00:00:00.000Z"
        },
        {
          id: "newer",
          userPrimaryPokemon: "dragapult",
          opponentPrimaryPokemon: "gardevoir",
          result: "tie",
          createdAt: "2026-01-05T00:00:00.000Z",
          updatedAt: "2026-01-06T00:00:00.000Z"
        }
      ]);

      expect(normalized.map((r) => r.id)).toEqual(["newer", "older"]);
      expect(normalized[1].updatedAt).toBe("2026-01-01T00:00:00.000Z");

      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const storage = createMemoryStorage({
        [MATCHUP_RECORDS_STORAGE_KEY]: "{not-json"
      });
      const persistence = createUserPersistence({ storage });
      expect(persistence.records.getSnapshot()).toEqual([]);
      consoleSpy.mockRestore();
    });

    it("validates matchup record drafts", () => {
      expect(
        validateMatchupRecordDraft({
          userPrimaryPokemon: "",
          userSecondaryPokemon: "",
          opponentPrimaryPokemon: "charizard",
          opponentSecondaryPokemon: "",
          result: "win",
          format: "",
          latestSet: "",
          notes: ""
        })
      ).toEqual({
        ok: false,
        error: "Please select a primary Pokemon for your deck"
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

      expect(
        validateMatchupRecordDraft({
          userPrimaryPokemon: "Raging Bolt",
          userSecondaryPokemon: "Ogerpon",
          opponentPrimaryPokemon: "Charizard",
          opponentSecondaryPokemon: "",
          result: "win",
          format: "H-on",
          latestSet: "PBL",
          notes: "  won coin flip  "
        })
      ).toEqual({
        ok: true,
        data: {
          userPrimaryPokemon: "raging-bolt",
          userSecondaryPokemon: "ogerpon",
          opponentPrimaryPokemon: "charizard",
          opponentSecondaryPokemon: undefined,
          result: "win",
          format: "H-on",
          latestSet: "PBL",
          notes: "won coin flip"
        }
      });
    });
  });

  describe("saved decks", () => {
    it("creates, sorts newest-first by updatedAt, clears secondaryPokemon via undefined, and removes guest decks", () => {
      const storage = createMemoryStorage();
      const timestamps = [
        "2026-08-01T00:00:00.000Z",
        "2026-08-02T00:00:00.000Z",
        "2026-08-05T00:00:00.000Z"
      ];
      let nextId = 1;
      const persistence = createUserPersistence({
        storage,
        now: () => timestamps.shift() ?? "2026-08-10T00:00:00.000Z",
        generateId: () => `deck-${nextId++}`
      });

      const first = persistence.decks.create({
        label: "  Zard Pidgeot  ",
        deckList: "  4 Charmander OBF 26  ",
        primaryPokemon: "Charizard",
        secondaryPokemon: "Pidgeot"
      });
      const second = persistence.decks.create({
        label: "Dragapult",
        deckList: "4 Dreepy TWM 128",
        primaryPokemon: "dragapult"
      });

      expect(persistence.decks.getSnapshot().map((d) => d.id)).toEqual([
        second.id,
        first.id
      ]);

      // Updating first moves it to the top and clears secondaryPokemon via undefined
      const updated = persistence.decks.update(first.id, {
        label: "Pure Zard",
        deckList: "4 Charmander OBF 26",
        secondaryPokemon: undefined
      });

      expect(updated).toEqual({
        id: "deck-1",
        label: "Pure Zard",
        deckList: "4 Charmander OBF 26",
        primaryPokemon: "charizard",
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-05T00:00:00.000Z"
      });
      expect(persistence.decks.getSnapshot().map((d) => d.id)).toEqual([
        first.id,
        second.id
      ]);

      // Omitting secondaryPokemon preserves it
      const withSecondary = persistence.decks.update(second.id, {
        label: "Dragapult Dusknoir",
        deckList: "4 Dreepy TWM 128",
        secondaryPokemon: "dusknoir"
      });
      expect(withSecondary?.secondaryPokemon).toBe("dusknoir");

      const preserved = persistence.decks.update(second.id, {
        label: "Dragapult Dusknoir v2",
        deckList: "4 Dreepy TWM 128"
      });
      expect(preserved?.secondaryPokemon).toBe("dusknoir");

      expect(
        persistence.decks.update("missing", { label: "x", deckList: "y" })
      ).toBeNull();
      expect(persistence.decks.remove("missing")).toBe(false);
      expect(persistence.decks.remove(first.id)).toBe(true);
      expect(persistence.decks.getSnapshot().map((d) => d.id)).toEqual([
        second.id
      ]);
    });

    it("builds signed-in deck payloads without mutating guest storage", () => {
      const storage = createMemoryStorage();
      const persistence = createUserPersistence({
        storage,
        now: () => "2026-09-01T12:00:00.000Z",
        generateId: () => "cloud-deck-1"
      });

      const created = persistence.decks.buildCreate({
        label: "  Bolt  ",
        deckList: "  4 Raging Bolt TEF 123  ",
        primaryPokemon: "Raging Bolt",
        secondaryPokemon: "Ogerpon"
      });
      const updated = persistence.decks.buildUpdate(created, {
        label: "Pure Bolt",
        deckList: "4 Raging Bolt TEF 123",
        primaryPokemon: "not-a-pokemon",
        secondaryPokemon: undefined
      });

      expect(created.id).toBe("cloud-deck-1");
      expect(updated).toEqual({
        id: "cloud-deck-1",
        label: "Pure Bolt",
        deckList: "4 Raging Bolt TEF 123",
        primaryPokemon: "raging-bolt",
        createdAt: "2026-09-01T12:00:00.000Z",
        updatedAt: "2026-09-01T12:00:00.000Z"
      });
      expect(storage.getItem(SAVED_DECKS_STORAGE_KEY)).toBeNull();
      expect(persistence.decks.getSnapshot()).toEqual([]);
    });

    it("normalizes and validates saved deck drafts", () => {
      expect(
        normalizeSavedDecks([
          {
            id: "bad",
            label: "No mon",
            deckList: "x",
            createdAt: "2026-01-01"
          },
          {
            id: "good",
            label: "Bolt",
            deckList: "4 Raging Bolt TEF 123",
            primaryPokemon: "Raging Bolt",
            createdAt: "2026-01-01T00:00:00.000Z"
          }
        ])
      ).toEqual([
        {
          id: "good",
          label: "Bolt",
          deckList: "4 Raging Bolt TEF 123",
          primaryPokemon: "raging-bolt",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z"
        }
      ]);

      expect(
        validateSavedDeckDraft({
          label: " ",
          deckList: "4 Dreepy",
          primaryPokemon: "dragapult",
          secondaryPokemon: ""
        })
      ).toEqual({ ok: false, error: "Please enter a label for the deck" });

      expect(
        validateSavedDeckDraft({
          label: "Bolt",
          deckList: "4 Raging Bolt TEF 123",
          primaryPokemon: "Raging Bolt",
          secondaryPokemon: "not-a-pokemon"
        })
      ).toEqual({
        ok: false,
        error: "Please select a valid secondary Pokemon"
      });

      expect(
        validateSavedDeckDraft({
          label: "  Bolt  ",
          deckList: "  4 Raging Bolt TEF 123  ",
          primaryPokemon: "Raging Bolt",
          secondaryPokemon: ""
        })
      ).toEqual({
        ok: true,
        data: {
          label: "Bolt",
          deckList: "4 Raging Bolt TEF 123",
          primaryPokemon: "raging-bolt",
          secondaryPokemon: undefined
        }
      });
    });
  });

  describe("matchup settings", () => {
    it("normalizes defaults and maintains capped, deduplicated recent Pokemon lists", () => {
      const storage = createMemoryStorage();
      const persistence = createUserPersistence({ storage });

      const saved = persistence.settings.save({
        defaultFormat: "  H-on  ",
        defaultSet: "  pbl ",
        recentUserPrimary: [
          "Charizard",
          "dragapult",
          "charizard",
          "gardevoir",
          "raging-bolt",
          "pikachu",
          "mew"
        ],
        recentUserSecondary: ["invalid-mon", "pidgeot"],
        recentOpponentPrimary: [],
        recentOpponentSecondary: []
      });

      expect(saved).toEqual({
        defaultFormat: "H-on",
        defaultSet: "PBL",
        recentUserPrimary: [
          "charizard",
          "dragapult",
          "gardevoir",
          "raging-bolt",
          "pikachu"
        ],
        recentUserSecondary: ["pidgeot"],
        recentOpponentPrimary: [],
        recentOpponentSecondary: []
      });

      const updated = updateRecentPokemonSettings(saved, {
        userPrimary: "Mew",
        opponentPrimary: "Dragapult"
      });
      expect(updated.recentUserPrimary).toEqual([
        "mew",
        "charizard",
        "dragapult",
        "gardevoir",
        "raging-bolt"
      ]);
      expect(updated.recentOpponentPrimary).toEqual(["dragapult"]);
      expect(normalizeMatchupSettings(null)).toEqual(DEFAULT_MATCHUP_SETTINGS);
    });
  });

  describe("guest login sync", () => {
    it("skips syncRemote when guest storage is empty", async () => {
      const storage = createMemoryStorage();
      const persistence = createUserPersistence({ storage });
      const syncRemote = vi.fn().mockResolvedValue({});

      expect(persistence.hasGuestData()).toBe(false);
      const synced = await persistence.syncGuestData(syncRemote);

      expect(synced).toBe(false);
      expect(syncRemote).not.toHaveBeenCalled();
    });

    it("uploads guest data once and clears all guest storage keys on success", async () => {
      const storage = createMemoryStorage();
      const persistence = createUserPersistence({
        storage,
        now: () => "2026-09-01T00:00:00.000Z",
        generateId: () => "guest-1"
      });

      persistence.records.create({
        userPrimaryPokemon: "dragapult",
        opponentPrimaryPokemon: "charizard",
        result: "win"
      });
      persistence.decks.create({
        label: "Pult",
        deckList: "4 Dreepy TWM 128",
        primaryPokemon: "dragapult"
      });
      persistence.settings.save({
        ...DEFAULT_MATCHUP_SETTINGS,
        defaultFormat: "H-on",
        defaultSet: "PBL"
      });

      const receivedPayloads: GuestSyncPayload[] = [];
      const syncRemote = vi.fn(async (payload: GuestSyncPayload) => {
        receivedPayloads.push(payload);
      });

      expect(persistence.hasGuestData()).toBe(true);
      expect(await persistence.syncGuestData(syncRemote)).toBe(true);

      expect(syncRemote).toHaveBeenCalledTimes(1);
      expect(receivedPayloads[0].localRecords).toHaveLength(1);
      expect(receivedPayloads[0].localDecks).toHaveLength(1);
      expect(receivedPayloads[0].localSettings.defaultSet).toBe("PBL");

      expect(persistence.hasGuestData()).toBe(false);
      expect(persistence.records.getSnapshot()).toEqual([]);
      expect(persistence.decks.getSnapshot()).toEqual([]);
      expect(persistence.settings.getSnapshot()).toEqual(
        DEFAULT_MATCHUP_SETTINGS
      );
      expect(storage.getItem(MATCHUP_RECORDS_STORAGE_KEY)).toBeNull();
      expect(storage.getItem(SAVED_DECKS_STORAGE_KEY)).toBeNull();
      expect(storage.getItem(MATCHUP_SETTINGS_STORAGE_KEY)).toBeNull();

      // Subsequent login sync is a no-op
      expect(await persistence.syncGuestData(syncRemote)).toBe(false);
      expect(syncRemote).toHaveBeenCalledTimes(1);
    });

    it("preserves guest storage when syncRemote fails", async () => {
      const storage = createMemoryStorage();
      const persistence = createUserPersistence({
        storage,
        now: () => "2026-09-01T00:00:00.000Z",
        generateId: () => "guest-1"
      });

      persistence.records.create({
        userPrimaryPokemon: "pikachu",
        opponentPrimaryPokemon: "charizard",
        result: "loss"
      });

      const syncRemote = vi.fn().mockRejectedValue(new Error("offline"));

      await expect(persistence.syncGuestData(syncRemote)).rejects.toThrow(
        "offline"
      );
      expect(persistence.hasGuestData()).toBe(true);
      expect(persistence.records.getSnapshot()).toHaveLength(1);
      expect(storage.getItem(MATCHUP_RECORDS_STORAGE_KEY)).not.toBeNull();
    });

    it("keeps signed-in read cache isolated from guest sync and clears it independently", async () => {
      const storage = createMemoryStorage();
      const persistence = createUserPersistence({ storage });
      const syncRemote = vi.fn().mockResolvedValue({});

      expect(persistence.records.cloudCache.getSnapshot()).toBeNull();
      expect(persistence.decks.cloudCache.getSnapshot()).toBeNull();
      expect(persistence.settings.cloudCache.getSnapshot()).toBeNull();

      persistence.records.cloudCache.write([
        {
          id: "cloud-1",
          userPrimaryPokemon: "dragapult",
          opponentPrimaryPokemon: "charizard",
          result: "win",
          createdAt: "2026-09-01T00:00:00.000Z",
          updatedAt: "2026-09-01T00:00:00.000Z"
        }
      ]);
      persistence.decks.cloudCache.write([
        {
          id: "cloud-deck-1",
          label: "Pult",
          deckList: "4 Dreepy TWM 128",
          primaryPokemon: "dragapult",
          createdAt: "2026-09-01T00:00:00.000Z",
          updatedAt: "2026-09-01T00:00:00.000Z"
        }
      ]);
      persistence.settings.cloudCache.write({
        ...DEFAULT_MATCHUP_SETTINGS,
        defaultSet: "PBL"
      });

      // Cloud read cache must never be treated as guest data or uploaded on login
      expect(persistence.hasGuestData()).toBe(false);
      expect(await persistence.syncGuestData(syncRemote)).toBe(false);
      expect(syncRemote).not.toHaveBeenCalled();

      // Clearing cloud cache removes all three cache keys without affecting guest data
      persistence.clearCloudCache();
      expect(persistence.records.cloudCache.getSnapshot()).toBeNull();
      expect(persistence.decks.cloudCache.getSnapshot()).toBeNull();
      expect(persistence.settings.cloudCache.getSnapshot()).toBeNull();
      expect(storage.getItem(CLOUD_CACHE_RECORDS_KEY)).toBeNull();
      expect(storage.getItem(CLOUD_CACHE_DECKS_KEY)).toBeNull();
      expect(storage.getItem(CLOUD_CACHE_SETTINGS_KEY)).toBeNull();

      // Even if another tab writes directly to storage after a prior clear(), clearCloudCache still removes it
      storage.setItem(
        CLOUD_CACHE_RECORDS_KEY,
        JSON.stringify([
          {
            id: "tab-2",
            userPrimaryPokemon: "pikachu",
            opponentPrimaryPokemon: "charizard",
            result: "win",
            createdAt: "2026-09-02T00:00:00.000Z",
            updatedAt: "2026-09-02T00:00:00.000Z"
          }
        ])
      );
      persistence.clearCloudCache();
      expect(storage.getItem(CLOUD_CACHE_RECORDS_KEY)).toBeNull();
      expect(persistence.records.cloudCache.getSnapshot()).toBeNull();
    });
  });
});
