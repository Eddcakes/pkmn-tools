import { normalizePokemonSlug } from "@/utils/deckArchetype";
import type { MatchupRecord, MatchupResult } from "@/utils/matchupRecords";

import {
  createReactiveValueStore,
  type KeyValueStorage
} from "./reactiveStorage";

export type { MatchupRecord, MatchupResult };

export const RECONNECTING_ERROR =
  "Still reconnecting to your account. Please try again.";

export const MATCHUP_RECORDS_STORAGE_KEY = "pokemon-matchup-records";
export const SAVED_DECKS_STORAGE_KEY = "pokemon-saved-decks";
export const MATCHUP_SETTINGS_STORAGE_KEY = "pokemon-matchup-settings";

export const CLOUD_CACHE_RECORDS_KEY = "pokemon-cloud-cache-records";
export const CLOUD_CACHE_DECKS_KEY = "pokemon-cloud-cache-decks";
export const CLOUD_CACHE_SETTINGS_KEY = "pokemon-cloud-cache-settings";

const MAX_RECENT_POKEMON = 5;
export const EMPTY_RECORDS: MatchupRecord[] = [];
export const EMPTY_SAVED_DECKS: SavedDeck[] = [];

export interface CreateMatchupRecordInput {
  result: MatchupResult;
  userPrimaryPokemon: string;
  userSecondaryPokemon?: string;
  opponentPrimaryPokemon: string;
  opponentSecondaryPokemon?: string;
  format?: string;
  latestSet?: string;
  notes?: string;
}

export type UpdateMatchupRecordInput = Partial<CreateMatchupRecordInput>;

export interface MatchupRecordDraft {
  userPrimaryPokemon: string;
  userSecondaryPokemon: string;
  opponentPrimaryPokemon: string;
  opponentSecondaryPokemon: string;
  result: MatchupResult | "";
  format: string;
  latestSet: string;
  notes: string;
}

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
  secondaryPokemon?: string;
}

export interface SavedDeckDraft {
  label: string;
  deckList: string;
  primaryPokemon: string;
  secondaryPokemon: string;
}

export interface MatchupSettings {
  defaultFormat?: string;
  defaultSet?: string;
  recentUserPrimary: string[];
  recentUserSecondary: string[];
  recentOpponentPrimary: string[];
  recentOpponentSecondary: string[];
}

export interface RecentPokemonSelections {
  userPrimary?: string;
  userSecondary?: string;
  opponentPrimary?: string;
  opponentSecondary?: string;
}

export interface GuestSyncPayload {
  localDecks: SavedDeck[];
  localRecords: MatchupRecord[];
  localSettings: MatchupSettings;
}

export interface AuthSessionState {
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  hasAuthSession: boolean;
}

export interface DualSourceView<T> {
  value: T;
  isLoading: boolean;
  isReconnecting: boolean;
}

export interface UserPersistenceOptions {
  storage?: KeyValueStorage | null;
  now?: () => string;
  generateId?: () => string;
  onSyncError?: (error: unknown) => void;
}

export const DEFAULT_MATCHUP_SETTINGS: MatchupSettings = {
  defaultFormat: undefined,
  defaultSet: undefined,
  recentUserPrimary: [],
  recentUserSecondary: [],
  recentOpponentPrimary: [],
  recentOpponentSecondary: []
};

export function resolveDualSourceView<T>({
  isHydrated,
  auth,
  guestValue,
  cachedCloudValue,
  liveCloudValue,
  emptyValue,
  hasGuestValue
}: {
  isHydrated: boolean;
  auth: AuthSessionState;
  guestValue: T;
  cachedCloudValue: T | null;
  liveCloudValue: T | null;
  emptyValue: T;
  hasGuestValue: (value: T) => boolean;
}): DualSourceView<T> {
  const useCloudView =
    auth.isAuthenticated ||
    ((auth.isAuthLoading || auth.hasAuthSession) && cachedCloudValue !== null);

  const value = useCloudView
    ? (liveCloudValue ?? cachedCloudValue ?? emptyValue)
    : guestValue;

  const hasVisibleData = useCloudView
    ? liveCloudValue !== null || cachedCloudValue !== null
    : hasGuestValue(guestValue);

  const isLoading =
    !isHydrated ||
    (!hasVisibleData &&
      (auth.isAuthLoading || auth.isAuthenticated || auth.hasAuthSession));

  const isReconnecting =
    !auth.isAuthenticated && (auth.hasAuthSession || useCloudView);

  return { value, isLoading, isReconnecting };
}

export async function runDualSourceWrite<T>({
  auth,
  isReconnecting,
  writeGuest,
  writeRemote
}: {
  auth: Pick<AuthSessionState, "isAuthenticated">;
  isReconnecting: boolean;
  writeGuest: () => T | Promise<T>;
  writeRemote: () => Promise<T>;
}): Promise<T> {
  if (isReconnecting) {
    throw new Error(RECONNECTING_ERROR);
  }
  if (!auth.isAuthenticated) {
    return writeGuest();
  }
  return writeRemote();
}

function defaultGenerateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function normalizeOptionalString(value?: unknown): string | undefined {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

function normalizeUnknownSlug(value: unknown): string | undefined {
  return typeof value === "string" ? normalizePokemonSlug(value) : undefined;
}

function normalizeSet(value?: unknown): string | undefined {
  return normalizeOptionalString(value)?.toUpperCase();
}

function isValidResult(value: unknown): value is MatchupResult {
  return value === "win" || value === "loss" || value === "tie";
}

function compareIsoDesc(a: string, b: string): number {
  return new Date(b).getTime() - new Date(a).getTime();
}

function compareRecordsNewest(a: MatchupRecord, b: MatchupRecord): number {
  return compareIsoDesc(a.createdAt, b.createdAt);
}

function compareDecksNewest(a: SavedDeck, b: SavedDeck): number {
  return compareIsoDesc(a.updatedAt, b.updatedAt);
}

function normalizeSortedList<T>(
  raw: unknown,
  normalizeItem: (entry: unknown) => T | null,
  compare: (a: T, b: T) => number,
  fallback: T[]
): T[] {
  if (!Array.isArray(raw)) {
    return fallback;
  }

  return raw
    .map(normalizeItem)
    .filter((item): item is T => item !== null)
    .toSorted(compare);
}

export function validateMatchupRecordDraft(
  draft: MatchupRecordDraft
): { ok: true; data: CreateMatchupRecordInput } | { ok: false; error: string } {
  const userPrimary = normalizePokemonSlug(draft.userPrimaryPokemon);
  if (!userPrimary) {
    return {
      ok: false,
      error: "Please select a primary Pokemon for your deck"
    };
  }

  const userSecondary = normalizePokemonSlug(draft.userSecondaryPokemon);
  if (draft.userSecondaryPokemon.trim() && !userSecondary) {
    return {
      ok: false,
      error: "Please select a valid secondary Pokemon for your deck"
    };
  }

  const opponentPrimary = normalizePokemonSlug(draft.opponentPrimaryPokemon);
  if (!opponentPrimary) {
    return {
      ok: false,
      error: "Please select a primary Pokemon for the opponent deck"
    };
  }

  const opponentSecondary = normalizePokemonSlug(
    draft.opponentSecondaryPokemon
  );
  if (draft.opponentSecondaryPokemon.trim() && !opponentSecondary) {
    return {
      ok: false,
      error: "Please select a valid secondary Pokemon for the opponent deck"
    };
  }

  if (!draft.result) {
    return { ok: false, error: "Please select match result" };
  }

  const format = normalizeOptionalString(draft.format);
  const latestSet = normalizeSet(draft.latestSet);
  if (format && !latestSet) {
    return {
      ok: false,
      error: "Please select latest set when format is selected"
    };
  }

  return {
    ok: true,
    data: {
      userPrimaryPokemon: userPrimary,
      userSecondaryPokemon: userSecondary,
      opponentPrimaryPokemon: opponentPrimary,
      opponentSecondaryPokemon: opponentSecondary,
      result: draft.result,
      format,
      latestSet,
      notes: normalizeOptionalString(draft.notes)
    }
  };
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

export function normalizeMatchupRecord(raw: unknown): MatchupRecord | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const c = raw as Record<string, unknown>;
  const userPrimaryPokemon = normalizeUnknownSlug(c.userPrimaryPokemon);
  const opponentPrimaryPokemon = normalizeUnknownSlug(c.opponentPrimaryPokemon);

  if (
    typeof c.id !== "string" ||
    !userPrimaryPokemon ||
    !opponentPrimaryPokemon ||
    !isValidResult(c.result) ||
    typeof c.createdAt !== "string"
  ) {
    return null;
  }

  const userSecondaryPokemon = normalizeUnknownSlug(c.userSecondaryPokemon);
  const opponentSecondaryPokemon = normalizeUnknownSlug(
    c.opponentSecondaryPokemon
  );
  const format = normalizeOptionalString(c.format);
  const latestSet = normalizeSet(c.latestSet);
  const notes = normalizeOptionalString(c.notes);

  return {
    id: c.id,
    userPrimaryPokemon,
    ...(userSecondaryPokemon ? { userSecondaryPokemon } : {}),
    opponentPrimaryPokemon,
    ...(opponentSecondaryPokemon ? { opponentSecondaryPokemon } : {}),
    ...(format ? { format } : {}),
    ...(latestSet ? { latestSet } : {}),
    result: c.result,
    ...(notes ? { notes } : {}),
    createdAt: c.createdAt,
    updatedAt: typeof c.updatedAt === "string" ? c.updatedAt : c.createdAt
  };
}

export function normalizeMatchupRecords(raw: unknown): MatchupRecord[] {
  return normalizeSortedList(
    raw,
    normalizeMatchupRecord,
    compareRecordsNewest,
    EMPTY_RECORDS
  );
}

export function normalizeSavedDeck(raw: unknown): SavedDeck | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const d = raw as Record<string, unknown>;
  const primaryPokemon = normalizeUnknownSlug(d.primaryPokemon);

  if (
    typeof d.id !== "string" ||
    typeof d.label !== "string" ||
    typeof d.deckList !== "string" ||
    typeof d.createdAt !== "string" ||
    !primaryPokemon
  ) {
    return null;
  }

  const secondaryPokemon = normalizeUnknownSlug(d.secondaryPokemon);
  return {
    id: d.id,
    label: d.label,
    deckList: d.deckList,
    primaryPokemon,
    ...(secondaryPokemon ? { secondaryPokemon } : {}),
    createdAt: d.createdAt,
    updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : d.createdAt
  };
}

export function normalizeSavedDecks(raw: unknown): SavedDeck[] {
  return normalizeSortedList(
    raw,
    normalizeSavedDeck,
    compareDecksNewest,
    EMPTY_SAVED_DECKS
  );
}

function normalizeRecentPokemonList(values: unknown): string[] {
  if (!Array.isArray(values)) {
    return [];
  }

  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const value of values) {
    const slug = normalizeUnknownSlug(value);
    if (!slug || seen.has(slug)) {
      continue;
    }

    seen.add(slug);
    normalized.push(slug);
    if (normalized.length >= MAX_RECENT_POKEMON) {
      break;
    }
  }

  return normalized;
}

function prependRecentPokemon(
  existing: string[],
  nextValue?: string
): string[] {
  const slug = normalizePokemonSlug(nextValue);
  return slug ? normalizeRecentPokemonList([slug, ...existing]) : existing;
}

export function normalizeMatchupSettings(raw: unknown): MatchupSettings {
  if (!raw || typeof raw !== "object") {
    return DEFAULT_MATCHUP_SETTINGS;
  }

  const c = raw as Record<string, unknown>;
  return {
    defaultFormat: normalizeOptionalString(c.defaultFormat),
    defaultSet: normalizeSet(c.defaultSet),
    recentUserPrimary: normalizeRecentPokemonList(c.recentUserPrimary),
    recentUserSecondary: normalizeRecentPokemonList(c.recentUserSecondary),
    recentOpponentPrimary: normalizeRecentPokemonList(c.recentOpponentPrimary),
    recentOpponentSecondary: normalizeRecentPokemonList(
      c.recentOpponentSecondary
    )
  };
}

export function updateRecentPokemonSettings(
  settings: MatchupSettings,
  selections: RecentPokemonSelections
): MatchupSettings {
  return {
    ...settings,
    recentUserPrimary: prependRecentPokemon(
      settings.recentUserPrimary,
      selections.userPrimary
    ),
    recentUserSecondary: prependRecentPokemon(
      settings.recentUserSecondary,
      selections.userSecondary
    ),
    recentOpponentPrimary: prependRecentPokemon(
      settings.recentOpponentPrimary,
      selections.opponentPrimary
    ),
    recentOpponentSecondary: prependRecentPokemon(
      settings.recentOpponentSecondary,
      selections.opponentSecondary
    )
  };
}

function isDefaultSettings(settings: MatchupSettings): boolean {
  return (
    settings.defaultFormat === undefined &&
    settings.defaultSet === undefined &&
    settings.recentUserPrimary.length === 0 &&
    settings.recentUserSecondary.length === 0 &&
    settings.recentOpponentPrimary.length === 0 &&
    settings.recentOpponentSecondary.length === 0
  );
}

function createCollectionSlice<TItem extends { id: string }, TCreate, TUpdate>({
  key,
  cloudCacheKey,
  storage,
  fallback,
  errorLabel,
  normalizeList,
  compare,
  buildCreate,
  buildUpdate
}: {
  key: string;
  cloudCacheKey: string;
  storage?: KeyValueStorage | null;
  fallback: TItem[];
  errorLabel: string;
  normalizeList: (raw: unknown) => TItem[];
  compare: (a: TItem, b: TItem) => number;
  buildCreate: (input: TCreate) => TItem;
  buildUpdate: (existing: TItem, updates: TUpdate) => TItem;
}) {
  const valueStore = createReactiveValueStore<TItem[]>({
    key,
    storage,
    fallback,
    parse: (raw) => normalizeList(JSON.parse(raw)),
    errorLabel
  });

  const cloudCache = createReactiveValueStore<TItem[] | null>({
    key: cloudCacheKey,
    storage,
    fallback: null,
    parse: (raw) => normalizeList(JSON.parse(raw)),
    errorLabel: `${errorLabel} cloud cache`
  });

  return {
    getSnapshot: valueStore.getSnapshot,
    getServerSnapshot: valueStore.getServerSnapshot,
    subscribe: valueStore.subscribe,
    clear: valueStore.clear,
    cloudCache,
    empty: fallback,
    normalizeList,
    buildCreate,
    buildUpdate,
    create: (input: TCreate): TItem => {
      const item = buildCreate(input);
      valueStore.write([...valueStore.getSnapshot(), item].toSorted(compare));
      return item;
    },
    update: (id: string, updates: TUpdate): TItem | null => {
      const current = valueStore.getSnapshot();
      const index = current.findIndex((item) => item.id === id);
      if (index === -1) {
        return null;
      }

      const updated = buildUpdate(current[index], updates);
      valueStore.write(
        current
          .map((item, i) => (i === index ? updated : item))
          .toSorted(compare)
      );
      return updated;
    },
    remove: (id: string): boolean => {
      const current = valueStore.getSnapshot();
      const next = current.filter((item) => item.id !== id);
      if (next.length === current.length) {
        return false;
      }

      valueStore.write(next);
      return true;
    }
  };
}

export type CollectionSlice<
  TItem extends { id: string },
  TCreate,
  TUpdate
> = ReturnType<typeof createCollectionSlice<TItem, TCreate, TUpdate>>;

export function createUserPersistence(options: UserPersistenceOptions = {}) {
  const now = options.now ?? (() => new Date().toISOString());
  const generateId = options.generateId ?? defaultGenerateId;
  const onSyncError =
    options.onSyncError ??
    ((error: unknown) => {
      console.error("Sync on login failed:", error);
    });

  let sessionGeneration = 0;
  let hasSynced = false;
  let inFlightSync = false;

  const records = createCollectionSlice<
    MatchupRecord,
    CreateMatchupRecordInput,
    UpdateMatchupRecordInput
  >({
    key: MATCHUP_RECORDS_STORAGE_KEY,
    cloudCacheKey: CLOUD_CACHE_RECORDS_KEY,
    storage: options.storage,
    fallback: EMPTY_RECORDS,
    errorLabel: "matchup records",
    normalizeList: normalizeMatchupRecords,
    compare: compareRecordsNewest,
    buildCreate: (input) => {
      const timestamp = now();
      const userSecondary = normalizePokemonSlug(input.userSecondaryPokemon);
      const opponentSecondary = normalizePokemonSlug(
        input.opponentSecondaryPokemon
      );
      const format = normalizeOptionalString(input.format);
      const latestSet = normalizeSet(input.latestSet);
      const notes = normalizeOptionalString(input.notes);

      return {
        id: generateId(),
        userPrimaryPokemon:
          normalizePokemonSlug(input.userPrimaryPokemon) ?? "",
        ...(userSecondary ? { userSecondaryPokemon: userSecondary } : {}),
        opponentPrimaryPokemon:
          normalizePokemonSlug(input.opponentPrimaryPokemon) ?? "",
        ...(opponentSecondary
          ? { opponentSecondaryPokemon: opponentSecondary }
          : {}),
        ...(format ? { format } : {}),
        ...(latestSet ? { latestSet } : {}),
        result: input.result,
        ...(notes ? { notes } : {}),
        createdAt: timestamp,
        updatedAt: timestamp
      };
    },
    buildUpdate: (existing, updates) => {
      const userPrimaryPokemon =
        updates.userPrimaryPokemon !== undefined
          ? (normalizePokemonSlug(updates.userPrimaryPokemon) ??
            existing.userPrimaryPokemon)
          : existing.userPrimaryPokemon;
      const opponentPrimaryPokemon =
        updates.opponentPrimaryPokemon !== undefined
          ? (normalizePokemonSlug(updates.opponentPrimaryPokemon) ??
            existing.opponentPrimaryPokemon)
          : existing.opponentPrimaryPokemon;
      const userSecondary =
        "userSecondaryPokemon" in updates
          ? normalizePokemonSlug(updates.userSecondaryPokemon)
          : existing.userSecondaryPokemon;
      const opponentSecondary =
        "opponentSecondaryPokemon" in updates
          ? normalizePokemonSlug(updates.opponentSecondaryPokemon)
          : existing.opponentSecondaryPokemon;
      const format =
        "format" in updates
          ? normalizeOptionalString(updates.format)
          : existing.format;
      const latestSet =
        "latestSet" in updates
          ? normalizeSet(updates.latestSet)
          : existing.latestSet;
      const notes =
        "notes" in updates
          ? normalizeOptionalString(updates.notes)
          : existing.notes;
      const result = isValidResult(updates.result)
        ? updates.result
        : existing.result;

      return {
        id: existing.id,
        userPrimaryPokemon,
        ...(userSecondary ? { userSecondaryPokemon: userSecondary } : {}),
        opponentPrimaryPokemon,
        ...(opponentSecondary
          ? { opponentSecondaryPokemon: opponentSecondary }
          : {}),
        ...(format ? { format } : {}),
        ...(latestSet ? { latestSet } : {}),
        result,
        ...(notes ? { notes } : {}),
        createdAt: existing.createdAt,
        updatedAt: now()
      };
    }
  });

  const decks = createCollectionSlice<
    SavedDeck,
    CreateSavedDeckInput,
    UpdateSavedDeckInput
  >({
    key: SAVED_DECKS_STORAGE_KEY,
    cloudCacheKey: CLOUD_CACHE_DECKS_KEY,
    storage: options.storage,
    fallback: EMPTY_SAVED_DECKS,
    errorLabel: "saved decks",
    normalizeList: normalizeSavedDecks,
    compare: compareDecksNewest,
    buildCreate: (input) => {
      const timestamp = now();
      const secondaryPokemon = normalizePokemonSlug(input.secondaryPokemon);
      return {
        id: generateId(),
        label: input.label.trim(),
        deckList: input.deckList.trim(),
        primaryPokemon: normalizePokemonSlug(input.primaryPokemon) ?? "",
        ...(secondaryPokemon ? { secondaryPokemon } : {}),
        createdAt: timestamp,
        updatedAt: timestamp
      };
    },
    buildUpdate: (existing, updates) => {
      const nextPrimary =
        updates.primaryPokemon !== undefined
          ? (normalizePokemonSlug(updates.primaryPokemon) ??
            existing.primaryPokemon)
          : existing.primaryPokemon;
      const nextSecondary =
        "secondaryPokemon" in updates
          ? normalizePokemonSlug(updates.secondaryPokemon)
          : existing.secondaryPokemon;

      return {
        id: existing.id,
        label: updates.label.trim(),
        deckList: updates.deckList.trim(),
        primaryPokemon: nextPrimary,
        ...(nextSecondary ? { secondaryPokemon: nextSecondary } : {}),
        createdAt: existing.createdAt,
        updatedAt: now()
      };
    }
  });

  const settingsStore = createReactiveValueStore<MatchupSettings>({
    key: MATCHUP_SETTINGS_STORAGE_KEY,
    storage: options.storage,
    fallback: DEFAULT_MATCHUP_SETTINGS,
    parse: (raw) => normalizeMatchupSettings(JSON.parse(raw)),
    errorLabel: "matchup settings"
  });

  const settingsCloudCache = createReactiveValueStore<MatchupSettings | null>({
    key: CLOUD_CACHE_SETTINGS_KEY,
    storage: options.storage,
    fallback: null,
    parse: (raw) => normalizeMatchupSettings(JSON.parse(raw)),
    errorLabel: "matchup settings cloud cache"
  });

  const settings = {
    getSnapshot: settingsStore.getSnapshot,
    getServerSnapshot: settingsStore.getServerSnapshot,
    subscribe: settingsStore.subscribe,
    clear: settingsStore.clear,
    cloudCache: settingsCloudCache,
    save: (nextSettings: MatchupSettings): MatchupSettings => {
      const normalized = normalizeMatchupSettings(nextSettings);
      settingsStore.write(normalized);
      return normalized;
    }
  };

  const hasGuestData = (): boolean =>
    records.getSnapshot().length > 0 ||
    decks.getSnapshot().length > 0 ||
    !isDefaultSettings(settings.getSnapshot());

  const clearGuestData = (): void => {
    records.clear();
    decks.clear();
    settings.clear();
  };

  const clearCloudCache = (): void => {
    records.cloudCache.clear();
    decks.cloudCache.clear();
    settings.cloudCache.clear();
  };

  const reconcileAuthSession = (
    auth: AuthSessionState,
    syncRemote: (payload: GuestSyncPayload) => Promise<unknown>
  ): void => {
    if (!auth.isAuthLoading && !auth.hasAuthSession) {
      sessionGeneration += 1;
      hasSynced = false;
      clearCloudCache();
      return;
    }

    if (!auth.isAuthenticated) {
      sessionGeneration += 1;
      hasSynced = false;
      return;
    }

    if (hasSynced || inFlightSync) {
      return;
    }

    if (!hasGuestData()) {
      hasSynced = true;
      return;
    }

    const generation = sessionGeneration;
    hasSynced = true;
    inFlightSync = true;

    void syncRemote({
      localDecks: decks.getSnapshot(),
      localRecords: records.getSnapshot(),
      localSettings: settings.getSnapshot()
    })
      .then(() => {
        inFlightSync = false;
        if (generation === sessionGeneration) {
          clearGuestData();
        }
      })
      .catch((error) => {
        inFlightSync = false;
        onSyncError(error);
        if (generation === sessionGeneration) {
          hasSynced = false;
        }
      });
  };

  const signOut = async (
    signOutRemote: () => Promise<unknown>
  ): Promise<void> => {
    sessionGeneration += 1;
    hasSynced = false;
    try {
      await signOutRemote();
    } finally {
      clearCloudCache();
    }
  };

  return {
    records,
    decks,
    settings,
    reconcileAuthSession,
    signOut
  };
}

export type UserPersistence = ReturnType<typeof createUserPersistence>;

export const userPersistence = createUserPersistence();
