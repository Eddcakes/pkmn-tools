"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useCallback, useMemo, useSyncExternalStore } from "react";

import {
  type CreateMatchupRecordInput,
  type MatchupRecordRemoteAdapter,
  matchupRecordsStore,
  normalizeMatchupRecord,
  type UpdateMatchupRecordInput
} from "@/stores/matchupRecordsStore";
import type { MatchupRecord } from "@/utils/matchupRecords";

import { api } from "../../convex/_generated/api";

export function useMatchupRecords() {
  const { isAuthenticated } = useConvexAuth();

  const convexRecords = useQuery(
    api.matchupRecords.list,
    isAuthenticated ? {} : "skip"
  );

  const convexUpsert = useMutation(api.matchupRecords.upsert);
  const convexRemove = useMutation(api.matchupRecords.remove);

  const localRecords = useSyncExternalStore(
    matchupRecordsStore.subscribe,
    matchupRecordsStore.getSnapshot,
    matchupRecordsStore.getServerSnapshot
  );

  const records = useMemo<MatchupRecord[]>(
    () =>
      isAuthenticated && convexRecords !== undefined
        ? convexRecords.map(normalizeMatchupRecord)
        : localRecords,
    [isAuthenticated, convexRecords, localRecords]
  );

  const remoteAdapter = useMemo<MatchupRecordRemoteAdapter | undefined>(
    () =>
      isAuthenticated
        ? {
            upsert: async (record) => {
              await convexUpsert({
                id: record.id,
                userPrimaryPokemon: record.userPrimaryPokemon,
                userSecondaryPokemon: record.userSecondaryPokemon,
                opponentPrimaryPokemon: record.opponentPrimaryPokemon,
                opponentSecondaryPokemon: record.opponentSecondaryPokemon,
                format: record.format,
                latestSet: record.latestSet,
                result: record.result,
                notes: record.notes,
                createdAt: record.createdAt,
                updatedAt: record.updatedAt ?? record.createdAt
              });
            },
            remove: async (id) => {
              await convexRemove({ id });
            }
          }
        : undefined,
    [isAuthenticated, convexUpsert, convexRemove]
  );

  const saveRecord = useCallback(
    (input: CreateMatchupRecordInput) =>
      matchupRecordsStore.create(input, remoteAdapter),
    [remoteAdapter]
  );

  const updateRecord = useCallback(
    (id: string, updates: UpdateMatchupRecordInput) => {
      const activeRecord = records.find((record) => record.id === id);
      return matchupRecordsStore.update(
        id,
        updates,
        remoteAdapter,
        activeRecord
      );
    },
    [records, remoteAdapter]
  );

  const deleteRecord = useCallback(
    (id: string) => matchupRecordsStore.remove(id, remoteAdapter),
    [remoteAdapter]
  );

  return {
    records,
    saveRecord,
    updateRecord,
    deleteRecord,
    isLoading: isAuthenticated && convexRecords === undefined
  };
}
