"use client";

import { useAuthActions, useAuthToken } from "@convex-dev/auth/react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useSyncExternalStore } from "react";

import type { ReactiveValueStore } from "@/stores/reactiveStorage";
import {
  type AuthSessionState,
  type CollectionSlice,
  DEFAULT_MATCHUP_SETTINGS,
  type MatchupSettings,
  normalizeMatchupSettings,
  resolveDualSourceView,
  runDualSourceWrite,
  userPersistence
} from "@/stores/userPersistence";

import { api } from "../../convex/_generated/api";

const emptySubscribe = () => () => {};

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function usePersistenceAuth(): AuthSessionState {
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
  auth: AuthSessionState;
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

  return resolveDualSourceView({
    isHydrated,
    auth,
    guestValue,
    cachedCloudValue,
    liveCloudValue: normalizedConvexValue,
    emptyValue,
    hasGuestValue
  });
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
  auth: AuthSessionState;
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

  const create = (input: TCreate): Promise<TItem> =>
    runDualSourceWrite({
      auth,
      isReconnecting,
      writeGuest: () => slice.create(input),
      writeRemote: async () => {
        const item = slice.buildCreate(input);
        await upsertRemote(item);
        return item;
      }
    });

  const update = (id: string, updates: TUpdate): Promise<TItem | null> =>
    runDualSourceWrite({
      auth,
      isReconnecting,
      writeGuest: () => slice.update(id, updates),
      writeRemote: async () => {
        const existing = items.find((item) => item.id === id);
        if (!existing) {
          return null;
        }

        const updated = slice.buildUpdate(existing, updates);
        await upsertRemote(updated);
        return updated;
      }
    });

  const remove = (id: string): Promise<boolean> =>
    runDualSourceWrite({
      auth,
      isReconnecting,
      writeGuest: () => slice.remove(id),
      writeRemote: async () => {
        await removeRemote({ id });
        return true;
      }
    });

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

  const saveSettings = (nextSettings: MatchupSettings): Promise<void> =>
    runDualSourceWrite({
      auth,
      isReconnecting,
      writeGuest: () => {
        userPersistence.settings.save(nextSettings);
      },
      writeRemote: async () => {
        await convexUpsert(normalizeMatchupSettings(nextSettings));
      }
    });

  return { settings, saveSettings, isLoading };
}

export function useUserAuth() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signIn, signOut } = useAuthActions();

  return {
    isAuthenticated,
    isLoading,
    signIn: async (provider: string) => {
      await signIn(provider);
    },
    signOut: () => userPersistence.signOut(signOut)
  };
}

export function useSyncOnLogin() {
  const auth = usePersistenceAuth();
  const syncMutation = useMutation(api.syncLocalData.syncOnLogin);

  useEffect(() => {
    userPersistence.reconcileAuthSession(
      {
        isAuthenticated: auth.isAuthenticated,
        isAuthLoading: auth.isAuthLoading,
        hasAuthSession: auth.hasAuthSession
      },
      (payload) => syncMutation(payload)
    );
  }, [
    auth.isAuthenticated,
    auth.hasAuthSession,
    auth.isAuthLoading,
    syncMutation
  ]);
}
