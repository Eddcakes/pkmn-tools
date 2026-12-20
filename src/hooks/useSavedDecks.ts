"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useCallback, useMemo, useSyncExternalStore } from "react";

import {
  type CreateSavedDeckInput,
  type SavedDeck,
  type SavedDeckRemoteAdapter,
  savedDecksStore,
  type UpdateSavedDeckInput
} from "@/stores/savedDecksStore";

import { api } from "../../convex/_generated/api";

export function useSavedDecks() {
  const { isAuthenticated } = useConvexAuth();

  const convexDecks = useQuery(
    api.savedDecks.list,
    isAuthenticated ? {} : "skip"
  );

  const convexUpsert = useMutation(api.savedDecks.upsert);
  const convexUpdate = useMutation(api.savedDecks.update);
  const convexRemove = useMutation(api.savedDecks.remove);

  const localDecks = useSyncExternalStore(
    savedDecksStore.subscribe,
    savedDecksStore.getSnapshot,
    savedDecksStore.getServerSnapshot
  );

  const decks = useMemo<SavedDeck[]>(
    () =>
      isAuthenticated && convexDecks !== undefined
        ? convexDecks.map((d) => ({
            id: d.clientId,
            label: d.label,
            deckList: d.deckList,
            primaryPokemon: d.primaryPokemon,
            secondaryPokemon: d.secondaryPokemon,
            createdAt: d.createdAt,
            updatedAt: d.updatedAt
          }))
        : localDecks,
    [isAuthenticated, convexDecks, localDecks]
  );

  const remoteAdapter = useMemo<SavedDeckRemoteAdapter | undefined>(
    () =>
      isAuthenticated
        ? {
            upsert: async (deck) => {
              await convexUpsert({
                clientId: deck.id,
                label: deck.label,
                deckList: deck.deckList,
                primaryPokemon: deck.primaryPokemon,
                secondaryPokemon: deck.secondaryPokemon,
                createdAt: deck.createdAt,
                updatedAt: deck.updatedAt
              });
            },
            update: async (id, updates) => {
              await convexUpdate({
                clientId: id,
                label: updates.label,
                deckList: updates.deckList,
                ...(updates.hasPrimaryPokemonUpdate
                  ? { primaryPokemon: updates.primaryPokemon }
                  : {}),
                ...(updates.hasSecondaryPokemonUpdate
                  ? { secondaryPokemon: updates.secondaryPokemon }
                  : {}),
                updatedAt: updates.updatedAt
              });
            },
            remove: async (id) => {
              await convexRemove({ clientId: id });
            }
          }
        : undefined,
    [isAuthenticated, convexUpsert, convexUpdate, convexRemove]
  );

  const saveDeck = useCallback(
    (input: CreateSavedDeckInput) =>
      savedDecksStore.create(input, remoteAdapter),
    [remoteAdapter]
  );

  const updateDeck = useCallback(
    (id: string, updates: UpdateSavedDeckInput) => {
      const activeDeck = decks.find((deck) => deck.id === id);
      return savedDecksStore.update(id, updates, remoteAdapter, activeDeck);
    },
    [decks, remoteAdapter]
  );

  const deleteDeck = useCallback(
    (id: string) => savedDecksStore.remove(id, remoteAdapter),
    [remoteAdapter]
  );

  return {
    decks,
    saveDeck,
    updateDeck,
    deleteDeck,
    isLoading: isAuthenticated && convexDecks === undefined
  };
}
