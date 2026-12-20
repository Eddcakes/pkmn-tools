"use client";

import { useConvexAuth, useMutation } from "convex/react";
import { useEffect, useRef } from "react";

import { runLoginSync } from "@/stores/loginSync";
import { matchupRecordsStore } from "@/stores/matchupRecordsStore";
import { matchupSettingsStore } from "@/stores/matchupSettingsStore";
import { savedDecksStore } from "@/stores/savedDecksStore";

import { api } from "../../convex/_generated/api";

/**
 * Runs once per login session. Merges local store state into Convex in a single
 * server-side transaction and refreshes all three reactive local stores.
 */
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

    void runLoginSync({
      recordsStore: matchupRecordsStore,
      settingsStore: matchupSettingsStore,
      decksStore: savedDecksStore,
      syncRemote: (payload) => syncMutation(payload)
    }).catch((error) => {
      console.error("Sync on login failed:", error);
      hasSynced.current = false;
    });
  }, [isAuthenticated, syncMutation]);
}
