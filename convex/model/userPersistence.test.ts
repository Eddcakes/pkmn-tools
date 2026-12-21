import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";

import { api } from "../_generated/api";
import schema from "../schema";
import { MAX_SAVED_DECKS, syncUserLocalData } from "./userPersistence";

const modules = import.meta.glob([
  "../**/*.ts",
  "../**/*.js",
  "!../**/*.test.ts",
  "!../**/*.d.ts"
]);

function createTestBackend() {
  return convexTest(schema, modules);
}

describe("Convex persistence and login sync", () => {
  describe("Authentication", () => {
    it("returns empty/null on unauthenticated reads and rejects unauthenticated writes", async () => {
      const t = createTestBackend();

      expect(await t.query(api.savedDecks.list, {})).toEqual([]);
      expect(await t.query(api.matchupRecords.list, {})).toEqual([]);
      expect(await t.query(api.matchupSettings.get, {})).toBeNull();

      await expect(
        t.mutation(api.savedDecks.upsert, {
          id: "deck-1",
          label: "Blocked",
          deckList: "4 Ralts SVI 84",
          primaryPokemon: "gardevoir",
          createdAt: "2026-08-01T00:00:00.000Z",
          updatedAt: "2026-08-01T00:00:00.000Z"
        })
      ).rejects.toThrow("Not authenticated");

      await expect(
        t.mutation(api.syncLocalData.syncOnLogin, {
          localDecks: [],
          localRecords: [],
          localSettings: {}
        })
      ).rejects.toThrow("Not authenticated");
    });
  });

  describe("Saved Decks", () => {
    it("clears secondaryPokemon across Convex RPC and isolates users", async () => {
      const t = createTestBackend();
      const alice = t.withIdentity({ subject: "user-alice" });
      const bob = t.withIdentity({ subject: "user-bob" });

      await alice.mutation(api.savedDecks.upsert, {
        id: "deck-1",
        label: "Gardevoir Tech",
        deckList: "4 Ralts SVI 84",
        primaryPokemon: "gardevoir",
        secondaryPokemon: "munkidori",
        createdAt: "2026-08-01T10:00:00.000Z",
        updatedAt: "2026-08-01T10:00:00.000Z"
      });
      await bob.mutation(api.savedDecks.upsert, {
        id: "deck-1",
        label: "Bob Charizard",
        deckList: "4 Charmander SVI 4",
        primaryPokemon: "charizard",
        createdAt: "2026-08-01T10:00:00.000Z",
        updatedAt: "2026-08-01T10:00:00.000Z"
      });

      // Clearing secondaryPokemon sends undefined, which Convex RPC strips.
      await alice.mutation(api.savedDecks.upsert, {
        id: "deck-1",
        label: "Pure Gardevoir",
        deckList: "4 Ralts SVI 84",
        primaryPokemon: "gardevoir",
        secondaryPokemon: undefined,
        createdAt: "2026-08-01T10:00:00.000Z",
        updatedAt: "2026-08-02T10:00:00.000Z"
      });

      const aliceDecks = await alice.query(api.savedDecks.list, {});
      expect(aliceDecks).toEqual([
        {
          id: "deck-1",
          label: "Pure Gardevoir",
          deckList: "4 Ralts SVI 84",
          primaryPokemon: "gardevoir",
          createdAt: "2026-08-01T10:00:00.000Z",
          updatedAt: "2026-08-02T10:00:00.000Z"
        }
      ]);
      expect("secondaryPokemon" in aliceDecks[0]).toBe(false);

      await alice.mutation(api.savedDecks.remove, { id: "deck-1" });
      expect(await alice.query(api.savedDecks.list, {})).toEqual([]);
      expect(await bob.query(api.savedDecks.list, {})).toHaveLength(1);
    });
  });

  describe("Matchup Records", () => {
    it("normalizes catalog format/set and clears all optional fields across Convex RPC", async () => {
      const t = createTestBackend();
      const user = t.withIdentity({ subject: "user-1" });

      await user.mutation(api.matchupRecords.upsert, {
        id: "rec-1",
        userPrimaryPokemon: "dragapult",
        userSecondaryPokemon: "dusknoir",
        opponentPrimaryPokemon: "charizard",
        opponentSecondaryPokemon: "pidgeot",
        format: " H-on ",
        latestSet: " pbl ",
        result: "win",
        notes: "strong late game",
        createdAt: "2026-08-01T10:00:00.000Z",
        updatedAt: "2026-08-01T10:00:00.000Z"
      });

      expect(await user.query(api.matchupRecords.list, {})).toEqual([
        {
          id: "rec-1",
          userPrimaryPokemon: "dragapult",
          userSecondaryPokemon: "dusknoir",
          opponentPrimaryPokemon: "charizard",
          opponentSecondaryPokemon: "pidgeot",
          format: "H-on",
          latestSet: "PBL",
          result: "win",
          notes: "strong late game",
          createdAt: "2026-08-01T10:00:00.000Z",
          updatedAt: "2026-08-01T10:00:00.000Z"
        }
      ]);

      await user.mutation(api.matchupRecords.upsert, {
        id: "rec-1",
        userPrimaryPokemon: "dragapult",
        userSecondaryPokemon: undefined,
        opponentPrimaryPokemon: "charizard",
        opponentSecondaryPokemon: undefined,
        format: undefined,
        latestSet: undefined,
        result: "loss",
        notes: undefined,
        createdAt: "2026-08-01T10:00:00.000Z",
        updatedAt: "2026-08-02T10:00:00.000Z"
      });

      const updated = await user.query(api.matchupRecords.list, {});
      expect(updated).toEqual([
        {
          id: "rec-1",
          userPrimaryPokemon: "dragapult",
          opponentPrimaryPokemon: "charizard",
          result: "loss",
          createdAt: "2026-08-01T10:00:00.000Z",
          updatedAt: "2026-08-02T10:00:00.000Z"
        }
      ]);

      await user.mutation(api.matchupRecords.remove, { id: "rec-1" });
      expect(await user.query(api.matchupRecords.list, {})).toEqual([]);
    });
  });

  describe("Matchup Settings", () => {
    it("clears defaultFormat and defaultSet across Convex RPC while preserving recent slots", async () => {
      const t = createTestBackend();
      const user = t.withIdentity({ subject: "user-1" });

      await user.mutation(api.matchupSettings.upsert, {
        defaultFormat: "H-on",
        defaultSet: "pbl",
        recentUserPrimary: [" Dragapult ", "dragapult", "Charizard"],
        recentUserSecondary: ["Dusknoir"],
        recentOpponentPrimary: ["Gardevoir"],
        recentOpponentSecondary: []
      });

      expect(await user.query(api.matchupSettings.get, {})).toEqual({
        defaultFormat: "H-on",
        defaultSet: "PBL",
        recentUserPrimary: ["dragapult", "charizard"],
        recentUserSecondary: ["dusknoir"],
        recentOpponentPrimary: ["gardevoir"],
        recentOpponentSecondary: []
      });

      await user.mutation(api.matchupSettings.upsert, {
        defaultFormat: undefined,
        defaultSet: undefined,
        recentUserPrimary: ["dragapult", "charizard"],
        recentUserSecondary: ["dusknoir"],
        recentOpponentPrimary: ["gardevoir"],
        recentOpponentSecondary: []
      });

      const cleared = await user.query(api.matchupSettings.get, {});
      expect(cleared).toEqual({
        recentUserPrimary: ["dragapult", "charizard"],
        recentUserSecondary: ["dusknoir"],
        recentOpponentPrimary: ["gardevoir"],
        recentOpponentSecondary: []
      });
      expect(cleared && "defaultFormat" in cleared).toBe(false);
      expect(cleared && "defaultSet" in cleared).toBe(false);

      // Omitting recent arrays preserves existing recent slots.
      await user.mutation(api.matchupSettings.upsert, {
        defaultFormat: "G-on"
      });
      expect(await user.query(api.matchupSettings.get, {})).toMatchObject({
        defaultFormat: "G-on",
        recentUserPrimary: ["dragapult", "charizard"]
      });
    });
  });

  describe("syncOnLogin", () => {
    it("reconciles conflicts, clears optional fields, merges settings, skips no-op reloads, and avoids N+1 queries", async () => {
      const t = createTestBackend();
      const user = t.withIdentity({ subject: "user-1" });

      await user.mutation(api.savedDecks.upsert, {
        id: "deck-server-newer",
        label: "Server Wins",
        deckList: "4 Ralts SVI 84",
        primaryPokemon: "gardevoir",
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-10T00:00:00.000Z"
      });
      await user.mutation(api.savedDecks.upsert, {
        id: "deck-local-newer",
        label: "Old Server Label",
        deckList: "4 Dreepy TWM 128",
        primaryPokemon: "dragapult",
        secondaryPokemon: "dusknoir",
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-05T00:00:00.000Z"
      });
      await user.mutation(api.matchupRecords.upsert, {
        id: "rec-local-clears",
        userPrimaryPokemon: "dragapult",
        userSecondaryPokemon: "dusknoir",
        opponentPrimaryPokemon: "charizard",
        format: "H-on",
        latestSet: "PBL",
        result: "win",
        notes: "stale note",
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-05T00:00:00.000Z"
      });
      await user.mutation(api.matchupSettings.upsert, {
        defaultFormat: "H-on",
        recentUserPrimary: ["charizard", "gardevoir"],
        recentUserSecondary: [],
        recentOpponentPrimary: ["lugia"],
        recentOpponentSecondary: []
      });

      const localRecords = [
        {
          id: "rec-local-clears",
          userPrimaryPokemon: "dragapult",
          userSecondaryPokemon: undefined,
          opponentPrimaryPokemon: "charizard",
          format: undefined,
          latestSet: undefined,
          result: "loss" as const,
          notes: undefined,
          createdAt: "2026-08-01T00:00:00.000Z",
          updatedAt: "2026-08-09T00:00:00.000Z"
        },
        ...Array.from({ length: 15 }, (_, index) => ({
          id: `rec-new-${index}`,
          userPrimaryPokemon: "gardevoir",
          opponentPrimaryPokemon: "dragapult",
          format: "H-on",
          latestSet: "pbl",
          result: "win" as const,
          createdAt: "2026-08-08T00:00:00.000Z",
          updatedAt: "2026-08-08T00:00:00.000Z"
        })),
        // Duplicate id with newer timestamp wins over rec-new-0
        {
          id: "rec-new-0",
          userPrimaryPokemon: "gardevoir",
          opponentPrimaryPokemon: "dragapult",
          format: "H-on",
          latestSet: "cri",
          result: "tie" as const,
          createdAt: "2026-08-08T00:00:00.000Z",
          updatedAt: "2026-08-11T00:00:00.000Z"
        }
      ];

      const { response, metrics } = await t.mutation(async (ctx) => {
        const result = await syncUserLocalData(ctx, "user-1", {
          localDecks: [
            {
              id: "deck-server-newer",
              label: "Stale Local Loses",
              deckList: "4 Ralts SVI 84",
              primaryPokemon: "gardevoir",
              createdAt: "2026-08-01T00:00:00.000Z",
              updatedAt: "2026-08-02T00:00:00.000Z"
            },
            {
              id: "deck-local-newer",
              label: "Local Wins & Clears Secondary",
              deckList: "4 Dreepy TWM 128",
              primaryPokemon: "dragapult",
              createdAt: "2026-08-01T00:00:00.000Z",
              updatedAt: "2026-08-12T00:00:00.000Z"
            },
            {
              id: "deck-brand-new",
              label: "New Offline Deck",
              deckList: "4 Pikachu SVI 62",
              primaryPokemon: "pikachu",
              createdAt: "2026-08-12T00:00:00.000Z",
              updatedAt: "2026-08-12T00:00:00.000Z"
            }
          ],
          localRecords,
          localSettings: {
            defaultFormat: "G-on",
            defaultSet: "cri",
            recentUserPrimary: ["dragapult", "Charizard", "miraidon"],
            recentUserSecondary: ["dusknoir"],
            recentOpponentPrimary: ["gholdengo"],
            recentOpponentSecondary: []
          }
        });
        return {
          response: result,
          metrics: await ctx.meta.getTransactionMetrics()
        };
      });

      // Exact query budget: 3 user tables + 2 catalog categories = 5 queries total (zero N+1)
      expect(metrics.databaseQueries.used).toBe(5);
      expect(response.decksSynced).toBe(2);
      expect(response.recordsSynced).toBe(16);
      expect(response.settingsSynced).toBe(true);

      const deckById = new Map(response.decks.map((d) => [d.id, d]));
      expect(deckById.get("deck-server-newer")?.label).toBe("Server Wins");
      expect(deckById.get("deck-local-newer")).toMatchObject({
        label: "Local Wins & Clears Secondary",
        primaryPokemon: "dragapult"
      });
      expect(
        "secondaryPokemon" in (deckById.get("deck-local-newer") ?? {})
      ).toBe(false);
      expect(deckById.has("deck-brand-new")).toBe(true);

      expect(response.records.find((r) => r.id === "rec-local-clears")).toEqual(
        {
          id: "rec-local-clears",
          userPrimaryPokemon: "dragapult",
          opponentPrimaryPokemon: "charizard",
          result: "loss",
          createdAt: "2026-08-01T00:00:00.000Z",
          updatedAt: "2026-08-09T00:00:00.000Z"
        }
      );
      expect(response.records.find((r) => r.id === "rec-new-0")).toMatchObject({
        result: "tie",
        latestSet: "CRI"
      });
      expect(response.settings).toEqual({
        defaultFormat: "H-on",
        defaultSet: "CRI",
        recentUserPrimary: ["charizard", "gardevoir", "dragapult", "miraidon"],
        recentUserSecondary: ["dusknoir"],
        recentOpponentPrimary: ["lugia", "gholdengo"],
        recentOpponentSecondary: []
      });

      // Re-syncing identical state performs zero DB writes.
      const reloadCheck = await t.mutation(async (ctx) => {
        const result = await syncUserLocalData(ctx, "user-1", {
          localDecks: response.decks,
          localRecords: response.records,
          localSettings: response.settings
        });
        return {
          result,
          metrics: await ctx.meta.getTransactionMetrics()
        };
      });
      expect(reloadCheck.result.decksSynced).toBe(0);
      expect(reloadCheck.result.recordsSynced).toBe(0);
      expect(reloadCheck.result.settingsSynced).toBe(false);
      expect(reloadCheck.metrics.documentsWritten.used).toBe(0);

      // Equal updatedAt with differing fields still lets client win the tie.
      const tieBroken = await user.mutation(api.syncLocalData.syncOnLogin, {
        localDecks: response.decks.map((deck) =>
          deck.id === "deck-brand-new"
            ? { ...deck, label: "Same-Timestamp Tie Edit" }
            : deck
        ),
        localRecords: response.records,
        localSettings: response.settings
      });
      expect(tieBroken.decksSynced).toBe(1);
      expect(
        tieBroken.decks.find((d) => d.id === "deck-brand-new")?.label
      ).toBe("Same-Timestamp Tie Edit");
    });

    it("inserts normalized settings on first login, caps merged recents at 5, strips unknown catalog values, and isolates users", async () => {
      const t = createTestBackend();
      const otherUser = t.withIdentity({ subject: "other-user" });
      const newUser = t.withIdentity({ subject: "new-user" });

      await otherUser.mutation(api.savedDecks.upsert, {
        id: "other-deck",
        label: "Other User Deck",
        deckList: "4 Pikachu SVI 62",
        primaryPokemon: "pikachu",
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-01T00:00:00.000Z"
      });

      const firstLogin = await newUser.mutation(api.syncLocalData.syncOnLogin, {
        localDecks: [],
        localRecords: [
          {
            id: "rec-bad-catalog",
            userPrimaryPokemon: "dragapult",
            opponentPrimaryPokemon: "charizard",
            format: "NOT-A-REAL-FORMAT",
            latestSet: "ZZZ",
            result: "win",
            createdAt: "2026-08-01T00:00:00.000Z",
            updatedAt: "not-a-date"
          }
        ],
        localSettings: {
          defaultFormat: "UNKNOWN-FORMAT",
          defaultSet: " pbl ",
          recentUserPrimary: [
            "dragapult",
            "charizard",
            "gardevoir",
            "gholdengo",
            "raging-bolt",
            "miraidon"
          ]
        }
      });

      expect(firstLogin.settingsSynced).toBe(true);
      expect(firstLogin.decks).toEqual([]);
      expect(firstLogin.records).toEqual([
        {
          id: "rec-bad-catalog",
          userPrimaryPokemon: "dragapult",
          opponentPrimaryPokemon: "charizard",
          result: "win",
          createdAt: "2026-08-01T00:00:00.000Z",
          updatedAt: "not-a-date"
        }
      ]);
      expect(firstLogin.settings).toEqual({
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

      await newUser.mutation(api.matchupSettings.upsert, {
        defaultSet: "PBL",
        recentUserPrimary: ["dragapult", "charizard", "gardevoir", "gholdengo"]
      });

      const secondLogin = await newUser.mutation(
        api.syncLocalData.syncOnLogin,
        {
          localDecks: [],
          localRecords: [],
          localSettings: {
            recentUserPrimary: ["Gardevoir", "miraidon", "lugia"]
          }
        }
      );

      expect(secondLogin.settings.recentUserPrimary).toEqual([
        "dragapult",
        "charizard",
        "gardevoir",
        "gholdengo",
        "miraidon"
      ]);
      expect(await otherUser.query(api.savedDecks.list, {})).toHaveLength(1);
    });

    it("falls back to by_user_and_client_id when server collection reaches the query cap", async () => {
      const t = createTestBackend();
      const user = t.withIdentity({ subject: "user-cap" });

      await t.run(async (ctx) => {
        for (let i = 0; i <= MAX_SAVED_DECKS; i++) {
          await ctx.db.insert("savedDecks", {
            userId: "user-cap",
            clientId: `deck-${i}`,
            label: `Deck ${i}`,
            deckList: "4 Ralts SVI 84",
            primaryPokemon: "gardevoir",
            createdAt: "2026-08-01T00:00:00.000Z",
            updatedAt: "2026-08-01T00:00:00.000Z"
          });
        }
      });

      await user.mutation(api.syncLocalData.syncOnLogin, {
        localDecks: [
          {
            id: "deck-0",
            label: "Updated Deck 0",
            deckList: "4 Ralts SVI 84",
            primaryPokemon: "gardevoir",
            createdAt: "2026-08-01T00:00:00.000Z",
            updatedAt: "2026-08-10T00:00:00.000Z"
          }
        ],
        localRecords: [],
        localSettings: {}
      });

      const matches = await t.run(async (ctx) =>
        ctx.db
          .query("savedDecks")
          .withIndex("by_user_and_client_id", (q) =>
            q.eq("userId", "user-cap").eq("clientId", "deck-0")
          )
          .collect()
      );
      expect(matches).toHaveLength(1);
      expect(matches[0]?.label).toBe("Updated Deck 0");
    });
  });
});
