import { normalizePokemonSlug } from "@/utils/deckArchetype";

import {
  createReactiveValueStore,
  type KeyValueStorage
} from "./reactiveStorage";

export interface SavedDeck {
  id: string;
  label: string;
  deckList: string;
  primaryPokemon: string;
  secondaryPokemon?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSavedDeckInput {
  label: string;
  deckList: string;
  primaryPokemon: string;
  secondaryPokemon?: string;
}

export interface UpdateSavedDeckInput {
  label: string;
  deckList: string;
  primaryPokemon?: string;
  secondaryPokemon?: string | null;
}

export interface SavedDeckRemoteAdapter {
  upsert: (deck: SavedDeck) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export interface SavedDecksStoreOptions {
  storage?: KeyValueStorage | null;
  now?: () => string;
  generateId?: () => string;
}

export const SAVED_DECKS_STORAGE_KEY = "pokemon-saved-decks";

const EMPTY_SAVED_DECKS: SavedDeck[] = [];

function defaultGenerateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export interface SavedDeckDraft {
  label: string;
  deckList: string;
  primaryPokemon: string;
  secondaryPokemon: string;
}

export function validateSavedDeckDraft(
  draft: SavedDeckDraft
): { ok: true; data: CreateSavedDeckInput } | { ok: false; error: string } {
  const label = draft.label.trim();
  if (!label) {
    return { ok: false, error: "Please enter a label for the deck" };
  }

  const deckList = draft.deckList.trim();
  if (!deckList) {
    return { ok: false, error: "Please enter a deck list" };
  }

  const primaryPokemon = normalizePokemonSlug(draft.primaryPokemon);
  if (!primaryPokemon) {
    return { ok: false, error: "Please select a deck primary Pokemon" };
  }

  const secondaryPokemon = normalizePokemonSlug(draft.secondaryPokemon);
  if (draft.secondaryPokemon.trim() && !secondaryPokemon) {
    return { ok: false, error: "Please select a valid secondary Pokemon" };
  }

  return {
    ok: true,
    data: { label, deckList, primaryPokemon, secondaryPokemon }
  };
}

export function normalizeSavedDeck(rawDeck: unknown): SavedDeck | null {
  if (!rawDeck || typeof rawDeck !== "object") {
    return null;
  }

  const deck = rawDeck as Record<string, unknown>;

  if (
    typeof deck.id !== "string" ||
    typeof deck.label !== "string" ||
    typeof deck.deckList !== "string" ||
    typeof deck.createdAt !== "string"
  ) {
    return null;
  }

  const updatedAt =
    typeof deck.updatedAt === "string" ? deck.updatedAt : deck.createdAt;
  const primaryPokemon =
    typeof deck.primaryPokemon === "string"
      ? normalizePokemonSlug(deck.primaryPokemon)
      : undefined;
  if (!primaryPokemon) {
    return null;
  }

  const secondaryPokemon =
    typeof deck.secondaryPokemon === "string"
      ? normalizePokemonSlug(deck.secondaryPokemon)
      : undefined;

  return {
    id: deck.id,
    label: deck.label,
    deckList: deck.deckList,
    primaryPokemon,
    ...(secondaryPokemon ? { secondaryPokemon } : {}),
    createdAt: deck.createdAt,
    updatedAt
  };
}

function sortSavedDecks(decks: SavedDeck[]): SavedDeck[] {
  return decks.toSorted(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function normalizeSavedDecks(rawDecks: unknown): SavedDeck[] {
  if (!Array.isArray(rawDecks)) {
    return EMPTY_SAVED_DECKS;
  }

  const normalized = rawDecks
    .map(normalizeSavedDeck)
    .filter((deck): deck is SavedDeck => deck !== null);

  return sortSavedDecks(normalized);
}

function parseStoredDecks(raw: string): SavedDeck[] {
  return normalizeSavedDecks(JSON.parse(raw));
}

export function createSavedDecksStore(options: SavedDecksStoreOptions = {}) {
  const now = options.now ?? (() => new Date().toISOString());
  const generateId = options.generateId ?? defaultGenerateId;

  const valueStore = createReactiveValueStore<SavedDeck[]>({
    key: SAVED_DECKS_STORAGE_KEY,
    storage: options.storage,
    fallback: EMPTY_SAVED_DECKS,
    parse: parseStoredDecks,
    errorLabel: "saved decks"
  });

  const create = async (
    input: CreateSavedDeckInput,
    remote?: SavedDeckRemoteAdapter
  ): Promise<SavedDeck> => {
    const timestamp = now();
    const primaryPokemon = normalizePokemonSlug(input.primaryPokemon) ?? "";
    const secondaryPokemon = normalizePokemonSlug(input.secondaryPokemon);
    const deck: SavedDeck = {
      id: generateId(),
      label: input.label.trim(),
      deckList: input.deckList.trim(),
      primaryPokemon,
      ...(secondaryPokemon ? { secondaryPokemon } : {}),
      createdAt: timestamp,
      updatedAt: timestamp
    };

    const previousRaw = valueStore.getRaw();
    const nextDecks = sortSavedDecks([...valueStore.getSnapshot(), deck]);
    valueStore.write(nextDecks);

    if (remote) {
      try {
        await remote.upsert(deck);
      } catch (error) {
        valueStore.restoreRaw(previousRaw);
        throw error;
      }
    }

    return deck;
  };

  const update = async (
    id: string,
    updates: UpdateSavedDeckInput,
    remote?: SavedDeckRemoteAdapter,
    authoritativeDeck?: SavedDeck
  ): Promise<SavedDeck | null> => {
    const currentDecks = valueStore.getSnapshot();
    const existingIndex = currentDecks.findIndex((deck) => deck.id === id);
    const baseDeck =
      authoritativeDeck ??
      (existingIndex !== -1 ? currentDecks[existingIndex] : undefined);

    if (!baseDeck) {
      return null;
    }

    const hasPrimaryPokemonUpdate = updates.primaryPokemon !== undefined;
    const hasSecondaryPokemonUpdate = updates.secondaryPokemon !== undefined;
    const nextPrimaryPokemon = hasPrimaryPokemonUpdate
      ? (normalizePokemonSlug(updates.primaryPokemon) ??
        baseDeck.primaryPokemon)
      : baseDeck.primaryPokemon;
    const nextSecondaryPokemon = hasSecondaryPokemonUpdate
      ? normalizePokemonSlug(updates.secondaryPokemon)
      : baseDeck.secondaryPokemon;
    const updatedAt = now();

    const updatedDeck: SavedDeck = {
      id,
      label: updates.label.trim(),
      deckList: updates.deckList.trim(),
      primaryPokemon: nextPrimaryPokemon,
      ...(nextSecondaryPokemon
        ? { secondaryPokemon: nextSecondaryPokemon }
        : {}),
      createdAt: baseDeck.createdAt,
      updatedAt
    };

    const nextDecks = sortSavedDecks(
      existingIndex !== -1
        ? currentDecks.map((deck, index) =>
            index === existingIndex ? updatedDeck : deck
          )
        : [...currentDecks, updatedDeck]
    );

    const previousRaw = valueStore.getRaw();
    valueStore.write(nextDecks);

    if (remote) {
      try {
        await remote.upsert(updatedDeck);
      } catch (error) {
        valueStore.restoreRaw(previousRaw);
        throw error;
      }
    }

    return updatedDeck;
  };

  const remove = async (
    id: string,
    remote?: SavedDeckRemoteAdapter
  ): Promise<boolean> => {
    const currentDecks = valueStore.getSnapshot();
    const nextDecks = currentDecks.filter((deck) => deck.id !== id);
    const existedLocally = nextDecks.length !== currentDecks.length;

    if (!existedLocally && !remote) {
      return false;
    }

    const previousRaw = valueStore.getRaw();
    if (existedLocally) {
      valueStore.write(nextDecks);
    }

    if (remote) {
      try {
        await remote.remove(id);
      } catch (error) {
        if (existedLocally) {
          valueStore.restoreRaw(previousRaw);
        }
        throw error;
      }
    }

    return true;
  };

  const replaceAll = (decks: SavedDeck[]): void => {
    valueStore.write(normalizeSavedDecks(decks));
  };

  return {
    getSnapshot: valueStore.getSnapshot,
    getServerSnapshot: valueStore.getServerSnapshot,
    subscribe: valueStore.subscribe,
    create,
    update,
    remove,
    replaceAll
  };
}

export type SavedDecksStore = ReturnType<typeof createSavedDecksStore>;

export const savedDecksStore = createSavedDecksStore();
