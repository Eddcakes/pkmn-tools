import { describe, expect, it, vi } from "vitest";

import {
  createMatchupRecordsStore,
  MATCHUP_RECORDS_STORAGE_KEY,
  type MatchupRecordRemoteAdapter,
  validateMatchupRecordDraft
} from "@/stores/matchupRecordsStore";
import { createMemoryStorage } from "@/stores/reactiveStorage";
import type { MatchupRecord } from "@/utils/matchupRecords";

describe("matchupRecordsStore", () => {
  it("normalizes stored records on read without mutating storage and strips extra keys", () => {
    const rawStored = JSON.stringify([
      {
        id: "rec-read-1",
        unknownField: "should-be-stripped",
        userPrimaryPokemon: " Charizard ",
        userSecondaryPokemon: " Pidgeot ",
        opponentPrimaryPokemon: " Dragapult ",
        result: "win",
        createdAt: "2026-08-01T10:00:00.000Z"
      }
    ]);
    const storage = createMemoryStorage({
      [MATCHUP_RECORDS_STORAGE_KEY]: rawStored
    });
    const setItemSpy = vi.spyOn(storage, "setItem");

    const store = createMatchupRecordsStore({ storage });
    const records = store.getSnapshot();

    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      id: "rec-read-1",
      userPrimaryPokemon: "charizard",
      userSecondaryPokemon: "pidgeot",
      opponentPrimaryPokemon: "dragapult",
      updatedAt: "2026-08-01T10:00:00.000Z"
    });
    expect("unknownField" in records[0]).toBe(false);
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it("supports local-only create, update, remove, and replaceAll while notifying subscribers", async () => {
    const storage = createMemoryStorage();
    let tick = 0;
    const store = createMatchupRecordsStore({
      storage,
      now: () => `2026-08-10T10:00:0${tick++}.000Z`,
      generateId: () => "rec-1"
    });

    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    const created = await store.create({
      userPrimaryPokemon: "Dragapult",
      userSecondaryPokemon: "Dusknoir",
      opponentPrimaryPokemon: "Charizard",
      result: "win",
      format: " H-on ",
      latestSet: " PBL ",
      notes: " close game "
    });

    expect(created).toMatchObject({
      id: "rec-1",
      userPrimaryPokemon: "dragapult",
      userSecondaryPokemon: "dusknoir",
      opponentPrimaryPokemon: "charizard",
      format: "H-on",
      latestSet: "PBL",
      notes: "close game"
    });
    expect(store.getSnapshot()).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);

    const updated = await store.update("rec-1", { result: "loss" });
    expect(updated?.result).toBe("loss");
    expect(updated?.createdAt).toBe(created.createdAt);
    expect(store.getSnapshot()[0]?.result).toBe("loss");
    expect(listener).toHaveBeenCalledTimes(2);

    const deleted = await store.remove("rec-1");
    expect(deleted).toBe(true);
    expect(store.getSnapshot()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(3);

    store.replaceAll([created]);
    expect(store.getSnapshot()).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(4);

    unsubscribe();
  });

  it("mirrors authenticated writes and rolls back local cache when remote upsert fails", async () => {
    const storage = createMemoryStorage();
    const store = createMatchupRecordsStore({
      storage,
      now: () => "2026-08-10T10:00:00.000Z",
      generateId: () => "rec-fail"
    });

    const remote: MatchupRecordRemoteAdapter = {
      upsert: vi.fn().mockRejectedValue(new Error("Convex offline")),
      remove: vi.fn()
    };

    await expect(
      store.create(
        {
          userPrimaryPokemon: "gardevoir",
          opponentPrimaryPokemon: "charizard",
          result: "win"
        },
        remote
      )
    ).rejects.toThrow("Convex offline");

    expect(store.getSnapshot()).toEqual([]);
    expect(storage.getItem(MATCHUP_RECORDS_STORAGE_KEY)).toBeNull();
  });

  it("updates a Convex-only record via upsert, clears optional fields, and rolls back on failure", async () => {
    const storage = createMemoryStorage();
    const store = createMatchupRecordsStore({
      storage,
      now: () => "2026-08-12T12:00:00.000Z"
    });

    const convexOnlyRecord: MatchupRecord = {
      id: "remote-only-1",
      userPrimaryPokemon: "dragapult",
      userSecondaryPokemon: "dusknoir",
      opponentPrimaryPokemon: "charizard",
      opponentSecondaryPokemon: "pidgeot",
      format: "H-on",
      latestSet: "PBL",
      notes: "initial notes",
      result: "win",
      createdAt: "2026-08-01T00:00:00.000Z",
      updatedAt: "2026-08-01T00:00:00.000Z"
    };

    const okRemote: MatchupRecordRemoteAdapter = {
      upsert: vi.fn().mockResolvedValue(undefined),
      remove: vi.fn()
    };

    const updated = await store.update(
      "remote-only-1",
      {
        userPrimaryPokemon: "dragapult",
        userSecondaryPokemon: undefined,
        opponentPrimaryPokemon: "charizard",
        opponentSecondaryPokemon: undefined,
        format: undefined,
        latestSet: undefined,
        notes: undefined,
        result: "tie"
      },
      okRemote,
      convexOnlyRecord
    );

    expect(updated).toEqual({
      id: "remote-only-1",
      userPrimaryPokemon: "dragapult",
      userSecondaryPokemon: undefined,
      opponentPrimaryPokemon: "charizard",
      opponentSecondaryPokemon: undefined,
      format: undefined,
      latestSet: undefined,
      notes: undefined,
      result: "tie",
      createdAt: "2026-08-01T00:00:00.000Z",
      updatedAt: "2026-08-12T12:00:00.000Z"
    });
    expect(okRemote.upsert).toHaveBeenCalledWith(updated);
    expect(store.getSnapshot()).toHaveLength(1);

    const failingRemote: MatchupRecordRemoteAdapter = {
      upsert: vi.fn().mockRejectedValue(new Error("Write rejected")),
      remove: vi.fn().mockRejectedValue(new Error("Delete rejected"))
    };

    await expect(
      store.update(
        "remote-only-1",
        { result: "loss" },
        failingRemote,
        updated ?? undefined
      )
    ).rejects.toThrow("Write rejected");
    expect(store.getSnapshot()[0]?.result).toBe("tie");

    await expect(store.remove("remote-only-1", failingRemote)).rejects.toThrow(
      "Delete rejected"
    );
    expect(store.getSnapshot()).toHaveLength(1);
  });

  it("prefers the authoritative Convex record over a stale localStorage copy during update", async () => {
    const storage = createMemoryStorage({
      [MATCHUP_RECORDS_STORAGE_KEY]: JSON.stringify([
        {
          id: "rec-shared",
          userPrimaryPokemon: "charizard",
          opponentPrimaryPokemon: "lugia",
          format: "G-on",
          notes: "stale local notes",
          result: "loss",
          createdAt: "2026-08-01T00:00:00.000Z",
          updatedAt: "2026-08-01T00:00:00.000Z"
        }
      ])
    });
    const store = createMatchupRecordsStore({
      storage,
      now: () => "2026-08-15T10:00:00.000Z"
    });

    const liveConvexRecord: MatchupRecord = {
      id: "rec-shared",
      userPrimaryPokemon: "charizard",
      userSecondaryPokemon: "pidgeot",
      opponentPrimaryPokemon: "lugia",
      format: "H-on",
      notes: "fresh convex notes",
      result: "win",
      createdAt: "2026-08-01T00:00:00.000Z",
      updatedAt: "2026-08-10T00:00:00.000Z"
    };

    const remote: MatchupRecordRemoteAdapter = {
      upsert: vi.fn().mockResolvedValue(undefined),
      remove: vi.fn()
    };

    const updated = await store.update(
      "rec-shared",
      { result: "tie" },
      remote,
      liveConvexRecord
    );

    expect(updated).toMatchObject({
      id: "rec-shared",
      userPrimaryPokemon: "charizard",
      userSecondaryPokemon: "pidgeot",
      format: "H-on",
      notes: "fresh convex notes",
      result: "tie",
      createdAt: "2026-08-01T00:00:00.000Z",
      updatedAt: "2026-08-15T10:00:00.000Z"
    });
    expect(remote.upsert).toHaveBeenCalledWith(updated);
    expect(store.getSnapshot()[0]?.notes).toBe("fresh convex notes");
  });

  it("validates and normalizes Matchup Record drafts", () => {
    expect(
      validateMatchupRecordDraft({
        userPrimaryPokemon: "",
        userSecondaryPokemon: "dusknoir",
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
        userPrimaryPokemon: "Dragapult",
        userSecondaryPokemon: "Dusknoir",
        opponentPrimaryPokemon: "Charizard",
        opponentSecondaryPokemon: "",
        result: "win",
        format: " H-on ",
        latestSet: " PBL ",
        notes: " clean win "
      })
    ).toEqual({
      ok: true,
      data: {
        userPrimaryPokemon: "dragapult",
        userSecondaryPokemon: "dusknoir",
        opponentPrimaryPokemon: "charizard",
        opponentSecondaryPokemon: undefined,
        result: "win",
        format: "H-on",
        latestSet: "PBL",
        notes: "clean win"
      }
    });
  });
});
