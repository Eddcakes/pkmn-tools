import { describe, expect, it, vi } from "vitest";

import { createMemoryStorage } from "@/stores/reactiveStorage";
import {
  CLOUD_CACHE_RECORDS_KEY,
  createUserPersistence,
  DEFAULT_MATCHUP_SETTINGS,
  type GuestSyncPayload,
  MATCHUP_RECORDS_STORAGE_KEY,
  RECONNECTING_ERROR,
  resolveDualSourceView,
  runDualSourceWrite,
  saveMatchupRecordWithRecents,
  updateRecentPokemonSettings,
  validateSavedDeckDraft
} from "@/stores/userPersistence";

function createDeferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("userPersistence", () => {
  describe("resolveDualSourceView & runDualSourceWrite", () => {
    it("resolves hydration, guest fallback, cached-cloud reconnect, and live cloud views", () => {
      // Pre-hydration always shows loading
      expect(
        resolveDualSourceView({
          isHydrated: false,
          auth: {
            isAuthenticated: false,
            isAuthLoading: false,
            hasAuthSession: false
          },
          guestValue: ["guest-1"],
          cachedCloudValue: null,
          liveCloudValue: null,
          emptyValue: [],
          hasGuestValue: (items) => items.length > 0
        })
      ).toEqual({
        value: ["guest-1"],
        isLoading: true,
        isReconnecting: false
      });

      // Reloading with cached cloud data avoids skeleton flash and marks reconnecting
      expect(
        resolveDualSourceView({
          isHydrated: true,
          auth: {
            isAuthenticated: false,
            isAuthLoading: true,
            hasAuthSession: true
          },
          guestValue: [],
          cachedCloudValue: ["cached-1"],
          liveCloudValue: null,
          emptyValue: [],
          hasGuestValue: (items) => items.length > 0
        })
      ).toEqual({
        value: ["cached-1"],
        isLoading: false,
        isReconnecting: true
      });

      // Authenticated live data supersedes cached cloud data and clears reconnecting
      expect(
        resolveDualSourceView({
          isHydrated: true,
          auth: {
            isAuthenticated: true,
            isAuthLoading: false,
            hasAuthSession: true
          },
          guestValue: [],
          cachedCloudValue: ["cached-1"],
          liveCloudValue: ["live-1"],
          emptyValue: [],
          hasGuestValue: (items) => items.length > 0
        })
      ).toEqual({
        value: ["live-1"],
        isLoading: false,
        isReconnecting: false
      });
    });

    it("blocks writes while reconnecting and routes guest vs authenticated writes", async () => {
      const writeGuest = vi.fn(() => "guest");
      const writeRemote = vi.fn(async () => "remote");

      await expect(
        runDualSourceWrite({
          auth: { isAuthenticated: false },
          isReconnecting: true,
          writeGuest,
          writeRemote
        })
      ).rejects.toThrow(RECONNECTING_ERROR);
      expect(writeGuest).not.toHaveBeenCalled();
      expect(writeRemote).not.toHaveBeenCalled();

      expect(
        await runDualSourceWrite({
          auth: { isAuthenticated: false },
          isReconnecting: false,
          writeGuest,
          writeRemote
        })
      ).toBe("guest");

      expect(
        await runDualSourceWrite({
          auth: { isAuthenticated: true },
          isReconnecting: false,
          writeGuest,
          writeRemote
        })
      ).toBe("remote");
    });
  });

  describe("reconcileAuthSession & signOut", () => {
    it("dedupes login sync, retries after failure, and clears guest data on success", async () => {
      const storage = createMemoryStorage();
      const onSyncError = vi.fn();
      const persistence = createUserPersistence({
        storage,
        now: () => "2026-09-01T12:00:00.000Z",
        generateId: () => "rec-1",
        onSyncError
      });

      persistence.records.create({
        userPrimaryPokemon: "Raging Bolt",
        opponentPrimaryPokemon: "Charizard",
        format: "H-on",
        latestSet: " pbl ",
        result: "win"
      });

      const received: GuestSyncPayload[] = [];
      const failingSync = vi.fn(async (payload: GuestSyncPayload) => {
        received.push(payload);
        throw new Error("offline");
      });

      const authed = {
        isAuthenticated: true,
        isAuthLoading: false,
        hasAuthSession: true
      };

      // First login sync fails -> guest data preserved
      persistence.reconcileAuthSession(authed, failingSync);
      await vi.waitFor(() => {
        expect(onSyncError).toHaveBeenCalledTimes(1);
      });
      expect(received[0]?.localRecords[0]?.latestSet).toBe("PBL");
      expect(storage.getItem(MATCHUP_RECORDS_STORAGE_KEY)).not.toBeNull();

      // Retry succeeds -> guest data cleared and subsequent calls deduped
      const okSync = vi.fn(async () => {});
      persistence.reconcileAuthSession(authed, okSync);
      persistence.reconcileAuthSession(authed, okSync);
      await vi.waitFor(() => {
        expect(storage.getItem(MATCHUP_RECORDS_STORAGE_KEY)).toBeNull();
      });
      expect(okSync).toHaveBeenCalledTimes(1);
    });

    it("guards guest data against stale in-flight sync and clears cloud cache in finally on signOut failure", async () => {
      const storage = createMemoryStorage();
      const persistence = createUserPersistence({
        storage,
        now: () => "2026-09-01T12:00:00.000Z",
        generateId: () => "guest-1"
      });

      persistence.records.create({
        userPrimaryPokemon: "dragapult",
        opponentPrimaryPokemon: "charizard",
        result: "win"
      });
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

      const pendingSync = createDeferred();
      persistence.reconcileAuthSession(
        {
          isAuthenticated: true,
          isAuthLoading: false,
          hasAuthSession: true
        },
        () => pendingSync.promise
      );

      // Sign out rejects remotely, yet cloud cache clears in finally
      await expect(
        persistence.signOut(() => Promise.reject(new Error("network down")))
      ).rejects.toThrow("network down");
      expect(storage.getItem(CLOUD_CACHE_RECORDS_KEY)).toBeNull();

      // Stale in-flight sync resolving after sign-out must NOT clear guest data
      pendingSync.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(persistence.records.getSnapshot()).toHaveLength(1);

      // Expired session also clears cloud cache written by another tab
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
      persistence.reconcileAuthSession(
        {
          isAuthenticated: false,
          isAuthLoading: false,
          hasAuthSession: false
        },
        vi.fn()
      );
      expect(storage.getItem(CLOUD_CACHE_RECORDS_KEY)).toBeNull();
    });
  });

  describe("normalization & draft validation", () => {
    it("uppercases latestSet on guest records and updates recent Pokemon non-fatally on save", async () => {
      const storage = createMemoryStorage();
      const persistence = createUserPersistence({
        storage,
        now: () => "2026-09-01T12:00:00.000Z",
        generateId: () => "rec-1"
      });

      const created = persistence.records.create({
        userPrimaryPokemon: "Dragapult",
        opponentPrimaryPokemon: "Charizard",
        format: "H-on",
        latestSet: " pbl ",
        result: "win"
      });
      expect(created.latestSet).toBe("PBL");

      const updated = persistence.records.update(created.id, {
        latestSet: " jtg "
      });
      expect(updated?.latestSet).toBe("JTG");

      const consoleErrorSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const saveSettings = vi.fn().mockRejectedValue(new Error("offline"));
      const saved = await saveMatchupRecordWithRecents({
        input: {
          userPrimaryPokemon: "mew",
          opponentPrimaryPokemon: "dragapult",
          result: "win"
        },
        settings: DEFAULT_MATCHUP_SETTINGS,
        saveRecord: async (input) => persistence.records.create(input),
        saveSettings
      });
      expect(saved.userPrimaryPokemon).toBe("mew");
      expect(saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          recentUserPrimary: ["mew"],
          recentOpponentPrimary: ["dragapult"]
        })
      );
      consoleErrorSpy.mockRestore();

      expect(
        validateSavedDeckDraft({
          label: "  Dragapult  ",
          deckList: "  4 Dreepy TWM 128  ",
          primaryPokemon: "Dragapult",
          secondaryPokemon: "Pidgeot"
        })
      ).toEqual({
        ok: true,
        data: {
          label: "Dragapult",
          deckList: "4 Dreepy TWM 128",
          primaryPokemon: "dragapult",
          secondaryPokemon: "pidgeot"
        }
      });

      expect(
        updateRecentPokemonSettings(
          {
            ...DEFAULT_MATCHUP_SETTINGS,
            recentUserPrimary: [
              "charizard",
              "dragapult",
              "gardevoir",
              "raging-bolt",
              "pikachu"
            ]
          },
          { userPrimary: "Mew", opponentPrimary: "Dragapult" }
        )
      ).toMatchObject({
        recentUserPrimary: [
          "mew",
          "charizard",
          "dragapult",
          "gardevoir",
          "raging-bolt"
        ],
        recentOpponentPrimary: ["dragapult"]
      });
    });
  });
});
