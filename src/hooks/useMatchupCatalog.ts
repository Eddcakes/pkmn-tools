"use client";

import { useQuery } from "convex/react";
import { useMemo } from "react";

import type { SelectOption } from "@/components/Select";

import { api } from "../../convex/_generated/api";

function toSelectOptions(
  items: ReadonlyArray<{ value: string }> | undefined
): SelectOption[] {
  if (!items) {
    return [];
  }

  return items.toReversed().map((item) => ({
    value: item.value,
    label: item.value
  }));
}

export function useMatchupCatalog() {
  const catalog = useQuery(api.matchupCatalog.list, {});

  const formatOptions = useMemo(
    () => toSelectOptions(catalog?.formats),
    [catalog?.formats]
  );
  const latestSetOptions = useMemo(
    () => toSelectOptions(catalog?.latestSets),
    [catalog?.latestSets]
  );

  return {
    formatOptions,
    latestSetOptions
  };
}
