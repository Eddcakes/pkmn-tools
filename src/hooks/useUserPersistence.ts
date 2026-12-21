"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useSyncExternalStore } from "react";

import {
  type CollectionSlice,
  DEFAULT_MATCHUP_SETTINGS,
  type MatchupSettings,
  normalizeMatchupSettings,
  userPersistence
} from "@/stores/userPersistence";

import { api } from "../../convex/_generated/api";

function useDualSourceCollection<
  TItem extends { id: string },
  TCreate,
  TUpdate
>({
  isAuthenticated,
  isAuthLoading,
  convexItems,
  slice,
  upsertRemote,
  removeRemote
}: {
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  convexItems: unknown;
  slice: CollectionSlice<TItem, TCreate, TUpdate>;
  upsertRemote: (item: TItem) => Promise<unknown>;
  removeRemote: (args: { id: string }) => Promise<unknown>;
}) {
  const guestItems = useSyncExternalStore(
    slice.subscribe,
    slice.getSnapshot,
    slice.getServerSnapshot
  );
  const cachedCloudItems = useSyncExternalStore(
    slice.cloudCache.subscribe,
    slice.cloudCache.getSnapshot,
    slice.cloudCache.getServerSnapshot
  );

  const normalizedConvexItems =
    isAuthenticated && convexItems !== undefined
      ? slice.normalizeList(convexItems)
      : null;

  useEffect(() => {
    if (normalizedConvexItems !== null) {
      slice.cloudCache.write(normalizedConvexItems);
    }
  }, [normalizedConvexItems, slice.cloudCache]);

  const items = isAuthenticated
    ? (normalizedConvexItems ?? cachedCloudItems ?? slice.empty)
    : isAuthLoading && cachedCloudItems !== null
      ? cachedCloudItems
      : guestItems;

  const isLoading =
    isAuthenticated &&
    normalizedConvexItems === null &&
    cachedCloudItems === null;

  const create = async (input: TCreate): Promise<TItem> => {
    if (!isAuthenticated) {
      return slice.create(input);
    }

    const item = slice.buildCreate(input);
    await upsertRemote(item);
    return item;
  };

  const update = async (
    id: string,
    updates: TUpdate
  ): Promise<TItem | null> => {
    if (!isAuthenticated) {
      return slice.update(id, updates);
    }

    const existing = items.find((item) => item.id === id);
    if (!existing) {
      return null;
    }

    const updated = slice.buildUpdate(existing, updates);
    await upsertRemote(updated);
    return updated;
  };

  const remove = async (id: string): Promise<boolean> => {
    if (!isAuthenticated) {
      return slice.remove(id);
    }

    await removeRemote({ id });
    return true;
  };

  return { items, create, update, remove, isLoading };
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
    slice: userPersistence.records,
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
    slice: userPersistence.decks,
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
  const cachedCloudSettings = useSyncExternalStore(
    userPersistence.settings.cloudCache.subscribe,
    userPersistence.settings.cloudCache.getSnapshot,
    userPersistence.settings.cloudCache.getServerSnapshot
  );

  const normalizedConvexSettings =
    isAuthenticated && convexSettings !== undefined
      ? convexSettings
        ? normalizeMatchupSettings(convexSettings)
        : DEFAULT_MATCHUP_SETTINGS
      : null;

  useEffect(() => {
    if (normalizedConvexSettings !== null) {
      userPersistence.settings.cloudCache.write(normalizedConvexSettings);
    }
  }, [normalizedConvexSettings]);

  const settings: MatchupSettings = isAuthenticated
    ? (normalizedConvexSettings ??
      cachedCloudSettings ??
      DEFAULT_MATCHUP_SETTINGS)
    : isAuthLoading && cachedCloudSettings !== null
      ? cachedCloudSettings
      : guestSettings;

  const isLoading =
    isAuthenticated &&
    normalizedConvexSettings === null &&
    cachedCloudSettings === null;

  const saveSettings = async (nextSettings: MatchupSettings): Promise<void> => {
    if (!isAuthenticated) {
      userPersistence.settings.save(nextSettings);
      return;
    }

    await convexUpsert(normalizeMatchupSettings(nextSettings));
  };

  return { settings, saveSettings, isLoading };
}

export function useSyncOnLogin() {
  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const hasSynced = useRef(false);
  const syncMutation = useMutation(api.syncLocalData.syncOnLogin);

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    if (!isAuthenticated) {
      hasSynced.current = false;
      userPersistence.clearCloudCache();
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
  }, [isAuthenticated, isAuthLoading, syncMutation]);
}
