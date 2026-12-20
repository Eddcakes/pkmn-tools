"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useCallback, useMemo, useSyncExternalStore } from "react";

import {
  type MatchupSettings,
  type MatchupSettingsRemoteAdapter,
  matchupSettingsStore,
  normalizeMatchupSettings
} from "@/stores/matchupSettingsStore";

import { api } from "../../convex/_generated/api";

export function useMatchupSettings() {
  const { isAuthenticated } = useConvexAuth();

  const convexSettings = useQuery(
    api.matchupSettings.get,
    isAuthenticated ? {} : "skip"
  );

  const convexUpsert = useMutation(api.matchupSettings.upsert);

  const localSettings = useSyncExternalStore(
    matchupSettingsStore.subscribe,
    matchupSettingsStore.getSnapshot,
    matchupSettingsStore.getServerSnapshot
  );

  const settings = useMemo<MatchupSettings>(
    () =>
      isAuthenticated && convexSettings !== undefined && convexSettings !== null
        ? normalizeMatchupSettings({
            defaultFormat:
              convexSettings.defaultFormat ?? localSettings.defaultFormat,
            defaultSet: convexSettings.defaultSet ?? localSettings.defaultSet,
            recentUserPrimary:
              convexSettings.recentUserPrimary ??
              localSettings.recentUserPrimary,
            recentUserSecondary:
              convexSettings.recentUserSecondary ??
              localSettings.recentUserSecondary,
            recentOpponentPrimary:
              convexSettings.recentOpponentPrimary ??
              localSettings.recentOpponentPrimary,
            recentOpponentSecondary:
              convexSettings.recentOpponentSecondary ??
              localSettings.recentOpponentSecondary
          })
        : localSettings,
    [isAuthenticated, convexSettings, localSettings]
  );

  const remoteAdapter = useMemo<MatchupSettingsRemoteAdapter | undefined>(
    () =>
      isAuthenticated
        ? {
            upsert: async (nextSettings) => {
              await convexUpsert({
                defaultFormat: nextSettings.defaultFormat,
                defaultSet: nextSettings.defaultSet,
                recentUserPrimary: nextSettings.recentUserPrimary,
                recentUserSecondary: nextSettings.recentUserSecondary,
                recentOpponentPrimary: nextSettings.recentOpponentPrimary,
                recentOpponentSecondary: nextSettings.recentOpponentSecondary
              });
            }
          }
        : undefined,
    [isAuthenticated, convexUpsert]
  );

  const saveSettings = useCallback(
    async (nextSettings: MatchupSettings): Promise<void> => {
      await matchupSettingsStore.save(nextSettings, remoteAdapter);
    },
    [remoteAdapter]
  );

  return {
    settings,
    saveSettings,
    isLoading: isAuthenticated && convexSettings === undefined
  };
}
