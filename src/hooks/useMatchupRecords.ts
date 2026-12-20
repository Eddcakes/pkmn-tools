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
  const convexUpdate = useMutation(api.matchupRecords.update);
  const convexRemove = useMutation(api.matchupRecords.remove);

  const localRecords = useSyncExternalStore(
    matchupRecordsStore.subscribe,
    matchupRecordsStore.getSnapshot,
    matchupRecordsStore.getServerSnapshot
  );

  const records = useMemo<MatchupRecord[]>(
    () =>
      isAuthenticated && convexRecords !== undefined
        ? convexRecords.map((r) =>
            normalizeMatchupRecord({
              id: r.clientId,
              userArchetype: r.userArchetype,
              opponentArchetype: r.opponentArchetype,
              userPrimaryPokemon: r.userPrimaryPokemon,
              userSecondaryPokemon: r.userSecondaryPokemon,
              opponentPrimaryPokemon: r.opponentPrimaryPokemon,
              opponentSecondaryPokemon: r.opponentSecondaryPokemon,
              format: r.format,
              latestSet: r.latestSet,
              result: r.result,
              notes: r.notes,
              createdAt: r.createdAt,
              updatedAt: r.updatedAt
            })
          )
        : localRecords,
    [isAuthenticated, convexRecords, localRecords]
  );

  const remoteAdapter = useMemo<MatchupRecordRemoteAdapter | undefined>(
    () =>
      isAuthenticated
        ? {
            upsert: async (record) => {
              await convexUpsert({
                clientId: record.id,
                userArchetype: record.userArchetype,
                opponentArchetype: record.opponentArchetype,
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
            update: async (id, updates) => {
              await convexUpdate({
                clientId: id,
                ...updates
              });
            },
            remove: async (id) => {
              await convexRemove({ clientId: id });
            }
          }
        : undefined,
    [isAuthenticated, convexUpsert, convexUpdate, convexRemove]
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
