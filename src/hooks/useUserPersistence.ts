"use client";

import { useAuthToken } from "@convex-dev/auth/react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useSyncExternalStore } from "react";

import type { ReactiveValueStore } from "@/stores/reactiveStorage";
import {
  type CollectionSlice,
  DEFAULT_MATCHUP_SETTINGS,
  type MatchupSettings,
  normalizeMatchupSettings,
  userPersistence
} from "@/stores/userPersistence";

import { api } from "../../convex/_generated/api";

const RECONNECTING_ERROR =
  "Still reconnecting to your account. Please try again.";

const emptySubscribe = () => () => {};

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function usePersistenceAuth() {
  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const authToken = useAuthToken();
  const hasAuthSession = isAuthenticated || authToken !== null;
  return { isAuthenticated, isAuthLoading, hasAuthSession };
}

function useDualSourceValue<T>({
  auth,
  guestStore,
  cloudCache,
  normalizedConvexValue,
  emptyValue,
  hasGuestValue
}: {
  auth: ReturnType<typeof usePersistenceAuth>;
  guestStore: Pick<
    ReactiveValueStore<T>,
    "subscribe" | "getSnapshot" | "getServerSnapshot"
  >;
  cloudCache: ReactiveValueStore<T | null>;
  normalizedConvexValue: T | null;
  emptyValue: T;
  hasGuestValue: (value: T) => boolean;
}) {
  const isHydrated = useIsHydrated();
  const guestValue = useSyncExternalStore(
    guestStore.subscribe,
    guestStore.getSnapshot,
    guestStore.getServerSnapshot
  );
  const cachedCloudValue = useSyncExternalStore(
    cloudCache.subscribe,
    cloudCache.getSnapshot,
    cloudCache.getServerSnapshot
  );

  useEffect(() => {
    if (normalizedConvexValue !== null) {
      cloudCache.write(normalizedConvexValue);
    }
  }, [normalizedConvexValue, cloudCache]);

  const useCloudView =
    auth.isAuthenticated ||
    ((auth.isAuthLoading || auth.hasAuthSession) && cachedCloudValue !== null);

  const value = useCloudView
    ? (normalizedConvexValue ?? cachedCloudValue ?? emptyValue)
    : guestValue;

  const hasVisibleData = useCloudView
    ? normalizedConvexValue !== null || cachedCloudValue !== null
    : hasGuestValue(guestValue);

  const isLoading =
    !isHydrated ||
    (!hasVisibleData &&
      (auth.isAuthLoading || auth.isAuthenticated || auth.hasAuthSession));

  const isReconnecting =
    !auth.isAuthenticated && (auth.hasAuthSession || useCloudView);

  return { value, isLoading, isReconnecting };
}

function useDualSourceCollection<
  TItem extends { id: string },
  TCreate,
  TUpdate
>({
  auth,
  convexItems,
  slice,
  upsertRemote,
  removeRemote
}: {
  auth: ReturnType<typeof usePersistenceAuth>;
  convexItems: unknown;
  slice: CollectionSlice<TItem, TCreate, TUpdate>;
  upsertRemote: (item: TItem) => Promise<unknown>;
  removeRemote: (args: { id: string }) => Promise<unknown>;
}) {
  const normalizedConvexItems =
    auth.isAuthenticated && convexItems !== undefined
      ? slice.normalizeList(convexItems)
      : null;

  const {
    value: items,
    isLoading,
    isReconnecting
  } = useDualSourceValue({
    auth,
    guestStore: slice,
    cloudCache: slice.cloudCache,
    normalizedConvexValue: normalizedConvexItems,
    emptyValue: slice.empty,
    hasGuestValue: (guestItems) => guestItems.length > 0
  });

  const create = async (input: TCreate): Promise<TItem> => {
    if (isReconnecting) {
      throw new Error(RECONNECTING_ERROR);
    }
    if (!auth.isAuthenticated) {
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
    if (isReconnecting) {
      throw new Error(RECONNECTING_ERROR);
    }
    if (!auth.isAuthenticated) {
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
    if (isReconnecting) {
      throw new Error(RECONNECTING_ERROR);
    }
    if (!auth.isAuthenticated) {
      return slice.remove(id);
    }

    await removeRemote({ id });
    return true;
  };

  return { items, create, update, remove, isLoading };
}

export function useMatchupRecords() {
  const auth = usePersistenceAuth();
  const convexRecords = useQuery(
    api.matchupRecords.list,
    auth.isAuthenticated ? {} : "skip"
  );
  const convexUpsert = useMutation(api.matchupRecords.upsert);
  const convexRemove = useMutation(api.matchupRecords.remove);

  const { items, create, update, remove, isLoading } = useDualSourceCollection({
    auth,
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
  const auth = usePersistenceAuth();
  const convexDecks = useQuery(
    api.savedDecks.list,
    auth.isAuthenticated ? {} : "skip"
  );
  const convexUpsert = useMutation(api.savedDecks.upsert);
  const convexRemove = useMutation(api.savedDecks.remove);

  const { items, create, update, remove, isLoading } = useDualSourceCollection({
    auth,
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
  const auth = usePersistenceAuth();
  const convexSettings = useQuery(
    api.matchupSettings.get,
    auth.isAuthenticated ? {} : "skip"
  );
  const convexUpsert = useMutation(api.matchupSettings.upsert);

  const normalizedConvexSettings =
    auth.isAuthenticated && convexSettings !== undefined
      ? convexSettings
        ? normalizeMatchupSettings(convexSettings)
        : DEFAULT_MATCHUP_SETTINGS
      : null;

  const {
    value: settings,
    isLoading,
    isReconnecting
  } = useDualSourceValue({
    auth,
    guestStore: userPersistence.settings,
    cloudCache: userPersistence.settings.cloudCache,
    normalizedConvexValue: normalizedConvexSettings,
    emptyValue: DEFAULT_MATCHUP_SETTINGS,
    hasGuestValue: () => true
  });

  const saveSettings = async (nextSettings: MatchupSettings): Promise<void> => {
    if (isReconnecting) {
      throw new Error(RECONNECTING_ERROR);
    }
    if (!auth.isAuthenticated) {
      userPersistence.settings.save(nextSettings);
      return;
    }

    await convexUpsert(normalizeMatchupSettings(nextSettings));
  };

  return { settings, saveSettings, isLoading };
}

export function useSyncOnLogin() {
  const auth = usePersistenceAuth();
  const hasSynced = useRef(false);
  const syncMutation = useMutation(api.syncLocalData.syncOnLogin);

  useEffect(() => {
    if (!auth.isAuthLoading && !auth.hasAuthSession) {
      hasSynced.current = false;
      userPersistence.clearCloudCache();
      return;
    }

    if (!auth.isAuthenticated) {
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
  }, [
    auth.isAuthenticated,
    auth.hasAuthSession,
    auth.isAuthLoading,
    syncMutation
  ]);
}
