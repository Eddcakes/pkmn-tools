import {
  type PokemonSlots,
  resolvePokemonSlots
} from "@/utils/archetypePokemon";

import {
  createReactiveValueStore,
  type KeyValueStorage
} from "./reactiveStorage";

export interface SavedDeck {
  id: string;
  label: string;
  deckList: string;
  primaryPokemon?: string;
  secondaryPokemon?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSavedDeckInput {
  label: string;
  deckList: string;
  primaryPokemon?: string;
  secondaryPokemon?: string;
}

export interface UpdateSavedDeckInput {
  label: string;
  deckList: string;
  primaryPokemon?: string | null;
  secondaryPokemon?: string | null;
}

export interface NormalizedSavedDeckUpdate {
  label: string;
  deckList: string;
  primaryPokemon?: string;
  secondaryPokemon?: string;
  hasPrimaryPokemonUpdate: boolean;
  hasSecondaryPokemonUpdate: boolean;
  updatedAt: string;
}

export interface SavedDeckRemoteAdapter {
  upsert: (deck: SavedDeck) => Promise<void>;
  update: (id: string, updates: NormalizedSavedDeckUpdate) => Promise<void>;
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

function normalizeOptionalPokemon(value?: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function getLegacyArchetypeLabels(deck: Record<string, unknown>): string[] {
  const rawArchetype = Array.isArray(deck.archetype)
    ? deck.archetype
    : Array.isArray(deck.archetypes)
      ? deck.archetypes
      : undefined;

  if (!rawArchetype) {
    return [];
  }

  return rawArchetype
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

function resolveLegacyArchetypeSlots(
  legacyArchetypeLabels: string[]
): PokemonSlots | undefined {
  if (legacyArchetypeLabels.length === 0) {
    return undefined;
  }

  const compositeLabel = legacyArchetypeLabels.join(" ");
  const compositeSlots = resolvePokemonSlots(compositeLabel);

  let primaryPokemon = compositeSlots.primaryPokemon;
  let secondaryPokemon = compositeSlots.secondaryPokemon;

  if (!primaryPokemon || !secondaryPokemon) {
    for (const label of legacyArchetypeLabels) {
      const entrySlots = resolvePokemonSlots(label);

      if (!primaryPokemon && entrySlots.primaryPokemon) {
        primaryPokemon = entrySlots.primaryPokemon;
      }

      if (!secondaryPokemon && entrySlots.secondaryPokemon) {
        secondaryPokemon = entrySlots.secondaryPokemon;
      }

      if (primaryPokemon && secondaryPokemon) {
        break;
      }
    }
  }

  if ((!primaryPokemon || !secondaryPokemon) && legacyArchetypeLabels[0]) {
    const firstEntrySlots = resolvePokemonSlots(legacyArchetypeLabels[0]);
    primaryPokemon ??= firstEntrySlots.primaryPokemon;
    secondaryPokemon ??= firstEntrySlots.secondaryPokemon;
  }

  if (!primaryPokemon && !secondaryPokemon) {
    return undefined;
  }

  return {
    ...(primaryPokemon ? { primaryPokemon } : {}),
    ...(secondaryPokemon ? { secondaryPokemon } : {})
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

  const directPrimaryPokemon =
    typeof deck.primaryPokemon === "string"
      ? normalizeOptionalPokemon(deck.primaryPokemon)
      : undefined;
  const directSecondaryPokemon =
    typeof deck.secondaryPokemon === "string"
      ? normalizeOptionalPokemon(deck.secondaryPokemon)
      : undefined;

  const fallbackSlots = resolveLegacyArchetypeSlots(
    getLegacyArchetypeLabels(deck)
  );

  const primaryPokemon = directPrimaryPokemon ?? fallbackSlots?.primaryPokemon;
  const secondaryPokemon =
    directSecondaryPokemon ?? fallbackSlots?.secondaryPokemon;

  return {
    id: deck.id,
    label: deck.label,
    deckList: deck.deckList,
    ...(primaryPokemon ? { primaryPokemon } : {}),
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

function normalizeSavedDecks(rawDecks: unknown): SavedDeck[] {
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
    const primaryPokemon = normalizeOptionalPokemon(input.primaryPokemon);
    const secondaryPokemon = normalizeOptionalPokemon(input.secondaryPokemon);
    const deck: SavedDeck = {
      id: generateId(),
      label: input.label.trim(),
      deckList: input.deckList.trim(),
      ...(primaryPokemon ? { primaryPokemon } : {}),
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
      ? normalizeOptionalPokemon(updates.primaryPokemon)
      : baseDeck.primaryPokemon;
    const nextSecondaryPokemon = hasSecondaryPokemonUpdate
      ? normalizeOptionalPokemon(updates.secondaryPokemon)
      : baseDeck.secondaryPokemon;
    const updatedAt = now();

    const updatedDeck: SavedDeck = {
      id,
      label: updates.label.trim(),
      deckList: updates.deckList.trim(),
      ...(nextPrimaryPokemon ? { primaryPokemon: nextPrimaryPokemon } : {}),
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
        await remote.update(id, {
          label: updatedDeck.label,
          deckList: updatedDeck.deckList,
          primaryPokemon: nextPrimaryPokemon,
          secondaryPokemon: nextSecondaryPokemon,
          hasPrimaryPokemonUpdate,
          hasSecondaryPokemonUpdate,
          updatedAt
        });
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
