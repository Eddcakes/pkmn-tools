import type { PkmnSelectorGroup } from "../components/PkmnSelector";
import type { MatchupRecord } from "./matchupRecords";
import { POKEMON_VISIBLE_OPTIONS } from "./pokemon";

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

export interface MatchupPokemonGroups {
  userPrimary: PkmnSelectorGroup[];
  userSecondary: PkmnSelectorGroup[];
  opponentPrimary: PkmnSelectorGroup[];
  opponentSecondary: PkmnSelectorGroup[];
}

export const MATCHUP_FILTER_PARAM_KEYS = [
  "userPrimary",
  "userSecondary",
  "opponentPrimary",
  "opponentSecondary",
  "format",
  "set",
  "from",
  "to"
] as const satisfies ReadonlyArray<keyof MatchupRecordFilters>;

export const EMPTY_DECK_FILTERS: MatchupDeckFilters = {
  userPrimary: "",
  userSecondary: "",
  opponentPrimary: "",
  opponentSecondary: ""
};

export const EMPTY_MATCHUP_FILTERS: MatchupRecordFilters = {
  ...EMPTY_DECK_FILTERS,
  format: "",
  set: "",
  from: "",
  to: ""
};

export const LATEST_SET_FILTER_STORAGE_KEY =
  "matchup-records-latest-set-filter";

const VISIBLE_POKEMON_LOOKUP = new Map(
  POKEMON_VISIBLE_OPTIONS.flatMap((option) => [
    [option.value.toLowerCase(), option.value],
    [option.label.toLowerCase(), option.value]
  ])
);

const POKEMON_LABEL_BY_VALUE = new Map(
  POKEMON_VISIBLE_OPTIONS.map((option) => [option.value, option.label])
);

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function normalizePokemonValue(value: string): string | null {
  const normalized = value.trim().toLowerCase();

  if (!normalized) {
    return "";
  }

  return VISIBLE_POKEMON_LOOKUP.get(normalized) ?? null;
}

export function normalizePokemonFilterValue(value: string | null): string {
  if (!value) {
    return "";
  }

  return normalizePokemonValue(value) ?? "";
}

export function normalizeDateFilterValue(value: string | null): string {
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

function normalizeTrimmedValue(value: string | null): string {
  return value?.trim() ?? "";
}

export function parseMatchupFiltersFromSearchParams(
  searchParams: Pick<URLSearchParams, "get">
): MatchupRecordFilters {
  return {
    userPrimary: normalizePokemonFilterValue(searchParams.get("userPrimary")),
    userSecondary: normalizePokemonFilterValue(
      searchParams.get("userSecondary")
    ),
    opponentPrimary: normalizePokemonFilterValue(
      searchParams.get("opponentPrimary")
    ),
    opponentSecondary: normalizePokemonFilterValue(
      searchParams.get("opponentSecondary")
    ),
    format: normalizeTrimmedValue(searchParams.get("format")),
    set: normalizeTrimmedValue(searchParams.get("set")),
    from: normalizeDateFilterValue(searchParams.get("from")),
    to: normalizeDateFilterValue(searchParams.get("to"))
  };
}

export function normalizeMatchupFilterValue<
  K extends keyof MatchupRecordFilters
>(key: K, value: string): string {
  switch (key) {
    case "userPrimary":
    case "userSecondary":
    case "opponentPrimary":
    case "opponentSecondary":
      return normalizePokemonFilterValue(value);
    case "from":
    case "to":
      return normalizeDateFilterValue(value);
    case "format":
    case "set":
      return value.trim();
  }
}

export function buildMatchupFilterSearchParams(
  currentSearchParams: Pick<URLSearchParams, "toString">,
  filters: MatchupRecordFilters
): URLSearchParams {
  const nextParams = new URLSearchParams(currentSearchParams.toString());

  for (const key of MATCHUP_FILTER_PARAM_KEYS) {
    const normalized = normalizeMatchupFilterValue(key, filters[key]);
    if (normalized) {
      nextParams.set(key, normalized);
    } else {
      nextParams.delete(key);
    }
  }

  return nextParams;
}

export function hasAnyDeckFilter(filters: MatchupDeckFilters): boolean {
  return Boolean(
    filters.userPrimary ||
    filters.userSecondary ||
    filters.opponentPrimary ||
    filters.opponentSecondary
  );
}

export function hasAnyMatchupFilter(filters: MatchupRecordFilters): boolean {
  return Boolean(
    hasAnyDeckFilter(filters) ||
    filters.format ||
    filters.set ||
    filters.from ||
    filters.to
  );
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

export function buildPokemonGroups(
  recentValues: string[],
  recentGroupLabel = "Recent"
): PkmnSelectorGroup[] {
  const recentOptions = recentValues
    .map((value) => {
      const label = POKEMON_LABEL_BY_VALUE.get(value);
      return label ? { value, label } : null;
    })
    .filter((option): option is { value: string; label: string } =>
      Boolean(option)
    );

  return [
    ...(recentOptions.length > 0
      ? [
          {
            label: recentGroupLabel,
            options: recentOptions
          }
        ]
      : []),
    {
      label: "All Pokemon",
      options: POKEMON_VISIBLE_OPTIONS
    }
  ];
}
