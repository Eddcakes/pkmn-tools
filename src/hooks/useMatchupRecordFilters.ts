"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo } from "react";

import {
  applyMatchupFilterChange,
  clearAllMatchupFilters,
  clearMatchupDeckFilters,
  type FilterTransition,
  type FilterUpdateOptions,
  type MatchupDeckFilters,
  type MatchupRecordFilters,
  readMatchupFilterState,
  restoreStoredLatestSetFilter,
  toggleMatchupDeckFilter
} from "@/utils/matchupRecordFilters";

function getBrowserSearchParams(): URLSearchParams | null {
  if (typeof window === "undefined") {
    return null;
  }

  return new URLSearchParams(window.location.search);
}

function commitBrowserUrlTransition(transition: FilterTransition | null): void {
  if (!transition || typeof window === "undefined") {
    return;
  }

  const nextQuery = transition.nextParams.toString();
  const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  if (nextUrl === currentUrl) {
    return;
  }

  if (transition.history === "push") {
    window.history.pushState(null, "", nextUrl);
  } else {
    window.history.replaceState(null, "", nextUrl);
  }
}

export function useMatchupRecordFilters() {
  const searchParams = useSearchParams();
  const searchParamsKey = searchParams.toString();

  const { filters, hasAnyFilter, hasAnyDeckFilter } = useMemo(
    () => readMatchupFilterState(searchParams),
    [searchParams]
  );

  useEffect(() => {
    const currentParams = new URLSearchParams(searchParamsKey);
    commitBrowserUrlTransition(restoreStoredLatestSetFilter(currentParams));
  }, [searchParamsKey]);

  const setFilter = useCallback(
    <K extends keyof MatchupRecordFilters>(
      key: K,
      value: string,
      options?: FilterUpdateOptions
    ) => {
      const currentParams = getBrowserSearchParams();
      if (!currentParams) {
        return;
      }

      commitBrowserUrlTransition(
        applyMatchupFilterChange(currentParams, key, value, options)
      );
    },
    []
  );

  const toggleDeckFilters = useCallback(
    (deck: MatchupDeckFilters, options?: FilterUpdateOptions): boolean => {
      const currentParams = getBrowserSearchParams();
      if (!currentParams) {
        return false;
      }

      const transition = toggleMatchupDeckFilter(currentParams, deck, options);
      commitBrowserUrlTransition(transition);
      return transition.activated;
    },
    []
  );

  const clearDeckFilters = useCallback((options?: FilterUpdateOptions) => {
    const currentParams = getBrowserSearchParams();
    if (!currentParams) {
      return;
    }

    commitBrowserUrlTransition(clearMatchupDeckFilters(currentParams, options));
  }, []);

  const clearAllFilters = useCallback((options?: FilterUpdateOptions) => {
    const currentParams = getBrowserSearchParams();
    if (!currentParams) {
      return;
    }

    commitBrowserUrlTransition(clearAllMatchupFilters(currentParams, options));
  }, []);

  return {
    filters,
    hasAnyFilter,
    hasAnyDeckFilter,
    setFilter,
    toggleDeckFilters,
    clearDeckFilters,
    clearAllFilters
  };
}
