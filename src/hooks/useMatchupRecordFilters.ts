"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo } from "react";

import {
  applyMatchupFilterChange,
  clearAllMatchupFilters,
  clearMatchupDeckFilters,
  type FilterTransition,
  type MatchupDeckFilters,
  type MatchupRecordFilters,
  readMatchupFilterState,
  restoreStoredLatestSetFilter,
  toggleMatchupDeckFilter
} from "@/utils/matchupRecordFilters";

const LATEST_SET_FILTER_STORAGE_KEY = "matchup-records-latest-set-filter";

function readStoredLatestSet(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage.getItem(LATEST_SET_FILTER_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredLatestSet(value: string): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    if (value) {
      window.localStorage.setItem(LATEST_SET_FILTER_STORAGE_KEY, value);
    } else {
      window.localStorage.removeItem(LATEST_SET_FILTER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions)
  }
}

function runBrowserUrlTransition<T extends FilterTransition>(
  buildTransition: (currentParams: URLSearchParams) => T | null
): T | null {
  if (typeof window === "undefined") {
    return null;
  }

  const transition = buildTransition(
    new URLSearchParams(window.location.search)
  );
  if (!transition) {
    return null;
  }

  if (transition.storedLatestSet !== undefined) {
    writeStoredLatestSet(transition.storedLatestSet);
  }

  const nextQuery = transition.nextParams.toString();
  const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  if (nextUrl !== currentUrl) {
    if (transition.history === "push") {
      window.history.pushState(null, "", nextUrl);
    } else {
      window.history.replaceState(null, "", nextUrl);
    }
  }

  return transition;
}

export function useMatchupRecordFilters() {
  const searchParams = useSearchParams();
  const searchParamsKey = searchParams.toString();

  const { filters, hasAnyFilter, hasAnyDeckFilter } = useMemo(
    () => readMatchupFilterState(searchParams),
    [searchParams]
  );

  useEffect(() => {
    if (searchParamsKey.length > 0) {
      return;
    }

    runBrowserUrlTransition((currentParams) =>
      restoreStoredLatestSetFilter(currentParams, readStoredLatestSet())
    );
  }, [searchParamsKey]);

  const setFilter = useCallback(
    <K extends keyof MatchupRecordFilters>(key: K, value: string) => {
      runBrowserUrlTransition((currentParams) =>
        applyMatchupFilterChange(currentParams, key, value)
      );
    },
    []
  );

  const toggleDeckFilter = useCallback((deck: MatchupDeckFilters): boolean => {
    const transition = runBrowserUrlTransition((currentParams) =>
      toggleMatchupDeckFilter(currentParams, deck)
    );
    return transition?.activated ?? false;
  }, []);

  const clearDeckFilters = useCallback(() => {
    runBrowserUrlTransition(clearMatchupDeckFilters);
  }, []);

  const clearAllFilters = useCallback(() => {
    runBrowserUrlTransition(clearAllMatchupFilters);
  }, []);

  return {
    filters,
    hasAnyFilter,
    hasAnyDeckFilter,
    setFilter,
    toggleDeckFilter,
    clearDeckFilters,
    clearAllFilters
  };
}
