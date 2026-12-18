import { type PokemonSlots, resolvePokemonSlots } from "./archetypePokemon";

export interface SavedDeck {
  id: string;
  label: string;
  deckList: string;
  primaryPokemon?: string;
  secondaryPokemon?: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = "pokemon-saved-decks";
const SAVED_DECKS_CHANGED_EVENT = "saved-decks-changed";

function notifySavedDecksChanged(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(new Event(SAVED_DECKS_CHANGED_EVENT));
}

export function subscribeSavedDecks(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handleStorageChange = (event: StorageEvent) => {
    if (event.storageArea !== window.localStorage) {
      return;
    }

    if (event.key !== STORAGE_KEY) {
      return;
    }

    onStoreChange();
  };
  const handleInTabChange = () => onStoreChange();

  window.addEventListener("storage", handleStorageChange);
  window.addEventListener(SAVED_DECKS_CHANGED_EVENT, handleInTabChange);

  return () => {
    window.removeEventListener("storage", handleStorageChange);
    window.removeEventListener(SAVED_DECKS_CHANGED_EVENT, handleInTabChange);
  };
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

  // Prefer a single composite label so mappings like "gholdengo joltik box" match.
  const compositeLabel = legacyArchetypeLabels.join(" ");
  const compositeSlots = resolvePokemonSlots(compositeLabel);

  let primaryPokemon = compositeSlots.primaryPokemon;
  let secondaryPokemon = compositeSlots.secondaryPokemon;

  // If composite mapping is partial/missing, progressively fill from each entry.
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

  // Final safety fallback to keep first-entry behavior compatible.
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

function normalizeSavedDeck(rawDeck: unknown): SavedDeck | null {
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
    typeof deck.primaryPokemon === "string" ? deck.primaryPokemon : undefined;
  const directSecondaryPokemon =
    typeof deck.secondaryPokemon === "string"
      ? deck.secondaryPokemon
      : undefined;

  const legacyArchetypeLabels = getLegacyArchetypeLabels(deck);
  const fallbackSlots = resolveLegacyArchetypeSlots(legacyArchetypeLabels);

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

function normalizeSavedDecks(rawDecks: unknown): SavedDeck[] {
  if (!Array.isArray(rawDecks)) {
    return [];
  }

  return rawDecks
    .map(normalizeSavedDeck)
    .filter((deck): deck is SavedDeck => deck !== null);
}

export function getSavedDecks(): SavedDeck[] {
  if (typeof window === "undefined") return [];

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const parsedDecks = stored ? JSON.parse(stored) : [];
    const decks = normalizeSavedDecks(parsedDecks);

    if (stored && JSON.stringify(parsedDecks) !== JSON.stringify(decks)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
    }

    // Sort by updatedAt descending (most recently updated first)
    return decks.toSorted(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch (error) {
    console.error("Error loading saved decks:", error);
    return [];
  }
}

export function replaceSavedDecks(decks: SavedDeck[]): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(normalizeSavedDecks(decks))
    );
    notifySavedDecksChanged();
  } catch (error) {
    console.error("Error replacing saved decks:", error);
    throw new Error("Failed to replace saved decks in local storage", {
      cause: error
    });
  }
}

export function saveDeck(
  label: string,
  deckList: string,
  primaryPokemon?: string,
  secondaryPokemon?: string
): SavedDeck {
  const deck: SavedDeck = {
    id: generateId(),
    label,
    deckList,
    ...(primaryPokemon ? { primaryPokemon } : {}),
    ...(secondaryPokemon ? { secondaryPokemon } : {}),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const decks = getSavedDecks();
  decks.push(deck);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
    notifySavedDecksChanged();
  } catch (error) {
    console.error("Error saving deck:", error);
    throw new Error("Failed to save deck to local storage", { cause: error });
  }

  return deck;
}

export function updateSavedDeck(
  id: string,
  label: string,
  deckList: string,
  primaryPokemon?: string | null,
  secondaryPokemon?: string | null
): SavedDeck | null {
  const decks = getSavedDecks();
  const deckIndex = decks.findIndex((deck) => deck.id === id);

  if (deckIndex === -1) return null;

  const hasPrimaryPokemonUpdate = primaryPokemon !== undefined;
  const hasSecondaryPokemonUpdate = secondaryPokemon !== undefined;
  const normalizedPrimaryPokemon = primaryPokemon?.trim()
    ? primaryPokemon.trim()
    : undefined;
  const normalizedSecondaryPokemon = secondaryPokemon?.trim()
    ? secondaryPokemon.trim()
    : undefined;

  decks[deckIndex] = {
    ...decks[deckIndex],
    label,
    deckList,
    ...(hasPrimaryPokemonUpdate
      ? { primaryPokemon: normalizedPrimaryPokemon }
      : {}),
    ...(hasSecondaryPokemonUpdate
      ? { secondaryPokemon: normalizedSecondaryPokemon }
      : {}),
    updatedAt: new Date().toISOString()
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
    notifySavedDecksChanged();
  } catch (error) {
    console.error("Error updating deck:", error);
    throw new Error("Failed to update deck in local storage", { cause: error });
  }

  return decks[deckIndex];
}

export function deleteSavedDeck(id: string): boolean {
  const decks = getSavedDecks();
  const filteredDecks = decks.filter((deck) => deck.id !== id);

  if (filteredDecks.length === decks.length) {
    return false; // Deck not found
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filteredDecks));
    notifySavedDecksChanged();
    return true;
  } catch (error) {
    console.error("Error deleting deck:", error);
    throw new Error("Failed to delete deck from local storage", {
      cause: error
    });
  }
}

export function getSavedDeckById(id: string): SavedDeck | null {
  const decks = getSavedDecks();
  return decks.find((deck) => deck.id === id) || null;
}

export function exportDeckToClipboard(deckList: string): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.clipboard) {
    return navigator.clipboard.writeText(deckList);
  } else {
    // Fallback for older browsers
    return new Promise((resolve, reject) => {
      try {
        const textArea = document.createElement("textarea");
        textArea.value = deckList;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  }
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}
