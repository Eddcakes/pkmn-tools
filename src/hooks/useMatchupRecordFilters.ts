"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo } from "react";

import {
  buildMatchupFilterSearchParams,
  EMPTY_DECK_FILTERS,
  EMPTY_MATCHUP_FILTERS,
  hasAnyDeckFilter,
  hasAnyMatchupFilter,
  LATEST_SET_FILTER_STORAGE_KEY,
  type MatchupDeckFilters,
  type MatchupRecordFilters,
  normalizeMatchupFilterValue,
  parseMatchupFiltersFromSearchParams
} from "@/utils/matchupRecordFilters";

export type FilterHistoryMode = "replace" | "push";

export interface FilterUpdateOptions {
  history?: FilterHistoryMode;
}

function readStoredLatestSet(): string {
  if (typeof window === "undefined") {
    return "";
  }

  try {
    return (
      window.localStorage.getItem(LATEST_SET_FILTER_STORAGE_KEY)?.trim() ?? ""
    );
  } catch {
    return "";
  }
}

function writeStoredLatestSet(value: string): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const trimmed = value.trim();
    if (trimmed) {
      window.localStorage.setItem(LATEST_SET_FILTER_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(LATEST_SET_FILTER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions)
  }
}

function updateBrowserUrl(
  nextFilters: MatchupRecordFilters,
  historyMode: FilterHistoryMode
): void {
  if (typeof window === "undefined") {
    return;
  }

  const currentParams = new URLSearchParams(window.location.search);
  const nextParams = buildMatchupFilterSearchParams(currentParams, nextFilters);
  const nextQuery = nextParams.toString();
  const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  if (nextUrl === currentUrl) {
    return;
  }

  if (historyMode === "push") {
    window.history.pushState(null, "", nextUrl);
  } else {
    window.history.replaceState(null, "", nextUrl);
  }
}

export function useMatchupRecordFilters() {
  const searchParams = useSearchParams();
  const searchParamsKey = searchParams.toString();

  const filters = useMemo(
    () => parseMatchupFiltersFromSearchParams(searchParams),
    [searchParams]
  );

  // Restore the saved latestSet when /matchup-records has no query params,
  // using replaceState so browser Back does not loop.
  useEffect(() => {
    if (searchParamsKey.length > 0) {
      return;
    }

    const storedLatestSet = readStoredLatestSet();
    if (!storedLatestSet) {
      return;
    }

    updateBrowserUrl(
      {
        ...EMPTY_MATCHUP_FILTERS,
        set: storedLatestSet
      },
      "replace"
    );
  }, [searchParamsKey]);

  const getCurrentFilters = useCallback((): MatchupRecordFilters => {
    if (typeof window === "undefined") {
      return filters;
    }

    return parseMatchupFiltersFromSearchParams(
      new URLSearchParams(window.location.search)
    );
  }, [filters]);

  const setFilter = useCallback(
    <K extends keyof MatchupRecordFilters>(
      key: K,
      value: string,
      options?: FilterUpdateOptions
    ) => {
      const normalized = normalizeMatchupFilterValue(key, value);
      if (key === "set") {
        writeStoredLatestSet(normalized);
      }

      const nextFilters: MatchupRecordFilters = {
        ...getCurrentFilters(),
        [key]: normalized
      };
      updateBrowserUrl(nextFilters, options?.history ?? "replace");
    },
    [getCurrentFilters]
  );

  const setDeckFilters = useCallback(
    (deck: MatchupDeckFilters, options?: FilterUpdateOptions) => {
      const nextFilters: MatchupRecordFilters = {
        ...getCurrentFilters(),
        userPrimary: normalizeMatchupFilterValue(
          "userPrimary",
          deck.userPrimary
        ),
        userSecondary: normalizeMatchupFilterValue(
          "userSecondary",
          deck.userSecondary
        ),
        opponentPrimary: normalizeMatchupFilterValue(
          "opponentPrimary",
          deck.opponentPrimary
        ),
        opponentSecondary: normalizeMatchupFilterValue(
          "opponentSecondary",
          deck.opponentSecondary
        )
      };
      updateBrowserUrl(nextFilters, options?.history ?? "replace");
    },
    [getCurrentFilters]
  );

  const clearDeckFilters = useCallback(
    (options?: FilterUpdateOptions) => {
      const nextFilters: MatchupRecordFilters = {
        ...getCurrentFilters(),
        ...EMPTY_DECK_FILTERS
      };
      updateBrowserUrl(nextFilters, options?.history ?? "replace");
    },
    [getCurrentFilters]
  );

  const clearAllFilters = useCallback((options?: FilterUpdateOptions) => {
    writeStoredLatestSet("");
    updateBrowserUrl(EMPTY_MATCHUP_FILTERS, options?.history ?? "replace");
  }, []);

  return {
    filters,
    hasAnyFilter: hasAnyMatchupFilter(filters),
    hasAnyDeckFilter: hasAnyDeckFilter(filters),
    setFilter,
    setDeckFilters,
    clearDeckFilters,
    clearAllFilters
  };
}
