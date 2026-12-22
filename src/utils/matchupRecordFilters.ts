import {
  createBrowserStorage,
  type KeyValueStorage
} from "@/stores/reactiveStorage";

import { normalizePokemonSlug } from "./deckArchetype";
import type { MatchupRecord } from "./matchupRecords";

export interface MatchupRecordFilters {
  userPrimary: string;
  userSecondary: string;
  opponentPrimary: string;
  opponentSecondary: string;
  format: string;
  set: string;
  from: string;
  to: string;
}

export type MatchupDeckFilters = Pick<
  MatchupRecordFilters,
  "userPrimary" | "userSecondary" | "opponentPrimary" | "opponentSecondary"
>;

export type FilterHistoryMode = "replace" | "push";

export interface FilterUpdateOptions {
  history?: FilterHistoryMode;
}

export interface MatchupFilterState {
  filters: MatchupRecordFilters;
  hasAnyFilter: boolean;
  hasAnyDeckFilter: boolean;
}

export interface FilterTransition {
  nextParams: URLSearchParams;
  history: FilterHistoryMode;
}

export interface DeckFilterToggleTransition extends FilterTransition {
  activated: boolean;
}

const MATCHUP_FILTER_PARAM_KEYS = [
  "userPrimary",
  "userSecondary",
  "opponentPrimary",
  "opponentSecondary",
  "format",
  "set",
  "from",
  "to"
] as const satisfies ReadonlyArray<keyof MatchupRecordFilters>;

const EMPTY_DECK_FILTERS: MatchupDeckFilters = {
  userPrimary: "",
  userSecondary: "",
  opponentPrimary: "",
  opponentSecondary: ""
};

const EMPTY_MATCHUP_FILTERS: MatchupRecordFilters = {
  ...EMPTY_DECK_FILTERS,
  format: "",
  set: "",
  from: "",
  to: ""
};

const LATEST_SET_FILTER_STORAGE_KEY = "matchup-records-latest-set-filter";
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function resolveStorage(
  storage?: KeyValueStorage | null
): KeyValueStorage | null {
  return storage === undefined ? createBrowserStorage() : storage;
}

function normalizeDateFilterValue(value: string | null): string {
  if (!value) {
    return "";
  }

  const trimmed = value.trim();
  const match = ISO_DATE_PATTERN.exec(trimmed);
  if (!match) {
    return "";
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return "";
  }

  return trimmed;
}

function normalizeFilterValue<K extends keyof MatchupRecordFilters>(
  key: K,
  value: string | null
): string {
  if (!value) {
    return "";
  }

  switch (key) {
    case "userPrimary":
    case "userSecondary":
    case "opponentPrimary":
    case "opponentSecondary":
      return normalizePokemonSlug(value) ?? "";
    case "from":
    case "to":
      return normalizeDateFilterValue(value);
    case "format":
    case "set":
      return value.trim();
  }
}

function parseFilters(
  searchParams: Pick<URLSearchParams, "get">
): MatchupRecordFilters {
  return {
    userPrimary: normalizeFilterValue(
      "userPrimary",
      searchParams.get("userPrimary")
    ),
    userSecondary: normalizeFilterValue(
      "userSecondary",
      searchParams.get("userSecondary")
    ),
    opponentPrimary: normalizeFilterValue(
      "opponentPrimary",
      searchParams.get("opponentPrimary")
    ),
    opponentSecondary: normalizeFilterValue(
      "opponentSecondary",
      searchParams.get("opponentSecondary")
    ),
    format: normalizeFilterValue("format", searchParams.get("format")),
    set: normalizeFilterValue("set", searchParams.get("set")),
    from: normalizeFilterValue("from", searchParams.get("from")),
    to: normalizeFilterValue("to", searchParams.get("to"))
  };
}

function buildSearchParams(
  currentSearchParams: Pick<URLSearchParams, "toString">,
  filters: MatchupRecordFilters
): URLSearchParams {
  const nextParams = new URLSearchParams(currentSearchParams.toString());

  for (const key of MATCHUP_FILTER_PARAM_KEYS) {
    const normalized = normalizeFilterValue(key, filters[key]);
    if (normalized) {
      nextParams.set(key, normalized);
    } else {
      nextParams.delete(key);
    }
  }

  return nextParams;
}

function hasAnyDeckFilter(filters: MatchupDeckFilters): boolean {
  return Boolean(
    filters.userPrimary ||
    filters.userSecondary ||
    filters.opponentPrimary ||
    filters.opponentSecondary
  );
}

function readStoredLatestSet(storage?: KeyValueStorage | null): string {
  const activeStorage = resolveStorage(storage);
  if (!activeStorage) {
    return "";
  }

  try {
    return normalizeFilterValue(
      "set",
      activeStorage.getItem(LATEST_SET_FILTER_STORAGE_KEY)
    );
  } catch {
    return "";
  }
}

function writeStoredLatestSet(
  value: string,
  storage?: KeyValueStorage | null
): void {
  const activeStorage = resolveStorage(storage);
  if (!activeStorage) {
    return;
  }

  try {
    const normalized = normalizeFilterValue("set", value);
    if (normalized) {
      activeStorage.setItem(LATEST_SET_FILTER_STORAGE_KEY, normalized);
    } else {
      activeStorage.removeItem(LATEST_SET_FILTER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions)
  }
}

export function readMatchupFilterState(
  searchParams: Pick<URLSearchParams, "get">
): MatchupFilterState {
  const filters = parseFilters(searchParams);
  const deckActive = hasAnyDeckFilter(filters);
  return {
    filters,
    hasAnyDeckFilter: deckActive,
    hasAnyFilter: Boolean(
      deckActive || filters.format || filters.set || filters.from || filters.to
    )
  };
}

export function restoreStoredLatestSetFilter(
  currentSearchParams: Pick<URLSearchParams, "toString">,
  storage?: KeyValueStorage | null
): FilterTransition | null {
  if (currentSearchParams.toString().length > 0) {
    return null;
  }

  const storedLatestSet = readStoredLatestSet(storage);
  if (!storedLatestSet) {
    return null;
  }

  return {
    nextParams: buildSearchParams(currentSearchParams, {
      ...EMPTY_MATCHUP_FILTERS,
      set: storedLatestSet
    }),
    history: "replace"
  };
}

export function applyMatchupFilterChange<K extends keyof MatchupRecordFilters>(
  currentSearchParams: Pick<URLSearchParams, "get" | "toString">,
  key: K,
  value: string,
  options?: FilterUpdateOptions,
  storage?: KeyValueStorage | null
): FilterTransition {
  const normalized = normalizeFilterValue(key, value);
  if (key === "set") {
    writeStoredLatestSet(normalized, storage);
  }

  const nextFilters: MatchupRecordFilters = {
    ...parseFilters(currentSearchParams),
    [key]: normalized
  };

  return {
    nextParams: buildSearchParams(currentSearchParams, nextFilters),
    history: options?.history ?? "replace"
  };
}

export function toggleMatchupDeckFilter(
  currentSearchParams: Pick<URLSearchParams, "get" | "toString">,
  deck: MatchupDeckFilters,
  options?: FilterUpdateOptions
): DeckFilterToggleTransition {
  const current = parseFilters(currentSearchParams);
  const normalizedDeck: MatchupDeckFilters = {
    userPrimary: normalizeFilterValue("userPrimary", deck.userPrimary),
    userSecondary: normalizeFilterValue("userSecondary", deck.userSecondary),
    opponentPrimary: normalizeFilterValue(
      "opponentPrimary",
      deck.opponentPrimary
    ),
    opponentSecondary: normalizeFilterValue(
      "opponentSecondary",
      deck.opponentSecondary
    )
  };

  const isCurrentlyActive = isDeckFilterEqual(current, normalizedDeck);
  const nextFilters: MatchupRecordFilters = {
    ...current,
    ...(isCurrentlyActive ? EMPTY_DECK_FILTERS : normalizedDeck)
  };

  return {
    nextParams: buildSearchParams(currentSearchParams, nextFilters),
    history: options?.history ?? "push",
    activated: !isCurrentlyActive
  };
}

export function clearMatchupDeckFilters(
  currentSearchParams: Pick<URLSearchParams, "get" | "toString">,
  options?: FilterUpdateOptions
): FilterTransition {
  const nextFilters: MatchupRecordFilters = {
    ...parseFilters(currentSearchParams),
    ...EMPTY_DECK_FILTERS
  };

  return {
    nextParams: buildSearchParams(currentSearchParams, nextFilters),
    history: options?.history ?? "replace"
  };
}

export function clearAllMatchupFilters(
  currentSearchParams: Pick<URLSearchParams, "toString">,
  options?: FilterUpdateOptions,
  storage?: KeyValueStorage | null
): FilterTransition {
  writeStoredLatestSet("", storage);

  return {
    nextParams: buildSearchParams(currentSearchParams, EMPTY_MATCHUP_FILTERS),
    history: options?.history ?? "replace"
  };
}

export function isDeckFilterEqual(
  current: MatchupDeckFilters,
  target: MatchupDeckFilters
): boolean {
  if (!hasAnyDeckFilter(target)) {
    return false;
  }

  return (
    current.userPrimary.toLowerCase() === target.userPrimary.toLowerCase() &&
    current.userSecondary.toLowerCase() ===
      target.userSecondary.toLowerCase() &&
    current.opponentPrimary.toLowerCase() ===
      target.opponentPrimary.toLowerCase() &&
    current.opponentSecondary.toLowerCase() ===
      target.opponentSecondary.toLowerCase()
  );
}

function startOfLocalDayTimestamp(dateValue: string): number {
  return new Date(`${dateValue}T00:00:00.000`).getTime();
}

function endOfLocalDayTimestamp(dateValue: string): number {
  return new Date(`${dateValue}T23:59:59.999`).getTime();
}

export function filterMatchupRecords(
  records: MatchupRecord[],
  filters: MatchupRecordFilters
): MatchupRecord[] {
  const userPrimary = filters.userPrimary.toLowerCase();
  const userSecondary = filters.userSecondary.toLowerCase();
  const opponentPrimary = filters.opponentPrimary.toLowerCase();
  const opponentSecondary = filters.opponentSecondary.toLowerCase();
  const format = filters.format.toLowerCase();
  const set = filters.set.toLowerCase();
  const startTimestamp = filters.from
    ? startOfLocalDayTimestamp(filters.from)
    : null;
  const endTimestamp = filters.to ? endOfLocalDayTimestamp(filters.to) : null;

  return records.filter((record) => {
    if (
      userPrimary &&
      record.userPrimaryPokemon?.toLowerCase() !== userPrimary
    ) {
      return false;
    }

    if (
      userSecondary &&
      record.userSecondaryPokemon?.toLowerCase() !== userSecondary
    ) {
      return false;
    }

    if (
      opponentPrimary &&
      record.opponentPrimaryPokemon?.toLowerCase() !== opponentPrimary
    ) {
      return false;
    }

    if (
      opponentSecondary &&
      record.opponentSecondaryPokemon?.toLowerCase() !== opponentSecondary
    ) {
      return false;
    }

    if (format && record.format?.toLowerCase() !== format) {
      return false;
    }

    if (set && record.latestSet?.toLowerCase() !== set) {
      return false;
    }

    if (startTimestamp !== null || endTimestamp !== null) {
      const createdAtTimestamp = new Date(record.createdAt).getTime();
      if (!Number.isFinite(createdAtTimestamp)) {
        return false;
      }

      if (startTimestamp !== null && createdAtTimestamp < startTimestamp) {
        return false;
      }

      if (endTimestamp !== null && createdAtTimestamp > endTimestamp) {
        return false;
      }
    }

    return true;
  });
}
