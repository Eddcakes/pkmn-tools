"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useSyncExternalStore } from "react";

import {
  DEFAULT_MATCHUP_SETTINGS,
  type GuestCollection,
  type MatchupRecord,
  type MatchupSettings,
  normalizeMatchupRecords,
  normalizeMatchupSettings,
  normalizeSavedDecks,
  type SavedDeck,
  userPersistence
} from "@/stores/userPersistence";

import { api } from "../../convex/_generated/api";

const EMPTY_RECORDS: MatchupRecord[] = [];
const EMPTY_DECKS: SavedDeck[] = [];

function useDualSourceCollection<
  TItem extends { id: string },
  TCreate,
  TUpdate
>({
  isAuthenticated,
  isAuthLoading,
  convexItems,
  emptyItems,
  normalizeList,
  guest,
  upsertRemote,
  removeRemote
}: {
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  convexItems: unknown;
  emptyItems: TItem[];
  normalizeList: (raw: unknown) => TItem[];
  guest: GuestCollection<TItem, TCreate, TUpdate>;
  upsertRemote: (item: TItem) => Promise<unknown>;
  removeRemote: (args: { id: string }) => Promise<unknown>;
}) {
  const guestItems = useSyncExternalStore(
    guest.subscribe,
    guest.getSnapshot,
    guest.getServerSnapshot
  );

  const items = isAuthenticated
    ? convexItems !== undefined
      ? normalizeList(convexItems)
      : emptyItems
    : guestItems;

  const create = async (input: TCreate): Promise<TItem> => {
    if (!isAuthenticated) {
      return guest.create(input);
    }

    const item = guest.buildCreate(input);
    await upsertRemote(item);
    return item;
  };

  const update = async (
    id: string,
    updates: TUpdate
  ): Promise<TItem | null> => {
    if (!isAuthenticated) {
      return guest.update(id, updates);
    }

    const existing = items.find((item) => item.id === id);
    if (!existing) {
      return null;
    }

    const updated = guest.buildUpdate(existing, updates);
    await upsertRemote(updated);
    return updated;
  };

  const remove = async (id: string): Promise<boolean> => {
    if (!isAuthenticated) {
      return guest.remove(id);
    }

    await removeRemote({ id });
    return true;
  };

  return {
    items,
    create,
    update,
    remove,
    isLoading: isAuthLoading || (isAuthenticated && convexItems === undefined)
  };
}

export function useMatchupRecords() {
  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const convexRecords = useQuery(
    api.matchupRecords.list,
    isAuthenticated ? {} : "skip"
  );
  const convexUpsert = useMutation(api.matchupRecords.upsert);
  const convexRemove = useMutation(api.matchupRecords.remove);

  const { items, create, update, remove, isLoading } = useDualSourceCollection({
    isAuthenticated,
    isAuthLoading,
    convexItems: convexRecords,
    emptyItems: EMPTY_RECORDS,
    normalizeList: normalizeMatchupRecords,
    guest: userPersistence.records,
    upsertRemote: convexUpsert,
    removeRemote: convexRemove
  });

  return {
    records: items,
    saveRecord: create,
    updateRecord: update,
    deleteRecord: remove,
    isLoading
  };
}

export function useSavedDecks() {
  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const convexDecks = useQuery(
    api.savedDecks.list,
    isAuthenticated ? {} : "skip"
  );
  const convexUpsert = useMutation(api.savedDecks.upsert);
  const convexRemove = useMutation(api.savedDecks.remove);

  const { items, create, update, remove, isLoading } = useDualSourceCollection({
    isAuthenticated,
    isAuthLoading,
    convexItems: convexDecks,
    emptyItems: EMPTY_DECKS,
    normalizeList: normalizeSavedDecks,
    guest: userPersistence.decks,
    upsertRemote: convexUpsert,
    removeRemote: convexRemove
  });

  return {
    decks: items,
    saveDeck: create,
    updateDeck: update,
    deleteDeck: remove,
    isLoading
  };
}

export function useMatchupSettings() {
  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const convexSettings = useQuery(
    api.matchupSettings.get,
    isAuthenticated ? {} : "skip"
  );
  const convexUpsert = useMutation(api.matchupSettings.upsert);

  const guestSettings = useSyncExternalStore(
    userPersistence.settings.subscribe,
    userPersistence.settings.getSnapshot,
    userPersistence.settings.getServerSnapshot
  );

  const settings: MatchupSettings = isAuthenticated
    ? convexSettings
      ? normalizeMatchupSettings(convexSettings)
      : DEFAULT_MATCHUP_SETTINGS
    : guestSettings;

  const saveSettings = async (nextSettings: MatchupSettings): Promise<void> => {
    if (!isAuthenticated) {
      userPersistence.settings.save(nextSettings);
      return;
    }

    await convexUpsert(normalizeMatchupSettings(nextSettings));
  };

  return {
    settings,
    saveSettings,
    isLoading:
      isAuthLoading || (isAuthenticated && convexSettings === undefined)
  };
}

export function useSyncOnLogin() {
  const { isAuthenticated } = useConvexAuth();
  const hasSynced = useRef(false);
  const syncMutation = useMutation(api.syncLocalData.syncOnLogin);

  useEffect(() => {
    if (!isAuthenticated) {
      hasSynced.current = false;
      return;
    }

    if (hasSynced.current) {
      return;
    }

    hasSynced.current = true;

    void userPersistence
      .syncGuestData((payload) => syncMutation(payload))
      .catch((error) => {
        console.error("Sync on login failed:", error);
        hasSynced.current = false;
      });
  }, [isAuthenticated, syncMutation]);
}
