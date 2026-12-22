"use client";

import type { RefObject } from "react";
import { useState } from "react";

import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { DeckPokemonBadge } from "@/components/DeckPokemonBadge";
import type { SelectOption } from "@/components/Select";
import { MatchupRecordsFilters } from "@/features/MatchupRecordsFilters";
import { formatDate, formatFileNameFromDateString } from "@/utils/date";
import type { MatchupPokemonGroups } from "@/utils/deckArchetype";
import type { MatchupRecordFilters } from "@/utils/matchupRecordFilters";
import type { MatchupRecord } from "@/utils/matchupRecords";

const INITIAL_VISIBLE_RECORDS = 5;
const SKELETON_ROWS = [0, 1, 2];

interface MatchupRecordsListProps {
  isLoading?: boolean;
  totalCount: number;
  filteredRecords: MatchupRecord[];
  filters: MatchupRecordFilters;
  hasAnyFilter: boolean;
  hasAnyDeckFilter: boolean;
  showFilters: boolean;
  onShowFiltersChange: (show: boolean) => void;
  onFilterChange: <K extends keyof MatchupRecordFilters>(
    key: K,
    value: string
  ) => void;
  onClearDeckFilters: () => void;
  onClearAllFilters: () => void;
  pokemonGroups: MatchupPokemonGroups;
  formatOptions: SelectOption[];
  latestSetOptions: SelectOption[];
  recordsListRef: RefObject<HTMLDivElement | null>;
  onEdit: (record: MatchupRecord) => void;
}

function getResultBadgeColour(result: string) {
  switch (result) {
    case "win":
      return "bg-green-100 text-green-800";
    case "loss":
      return "bg-red-100 text-red-800";
    case "tie":
      return "bg-gray-100 text-gray-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
}

export function MatchupRecordsList({
  isLoading = false,
  totalCount,
  filteredRecords,
  filters,
  hasAnyFilter,
  hasAnyDeckFilter,
  showFilters,
  onShowFiltersChange,
  onFilterChange,
  onClearDeckFilters,
  onClearAllFilters,
  pokemonGroups,
  formatOptions,
  latestSetOptions,
  recordsListRef,
  onEdit
}: MatchupRecordsListProps) {
  const [showAllRecords, setShowAllRecords] = useState(false);

  const hasMoreRecords = filteredRecords.length > INITIAL_VISIBLE_RECORDS;
  const displayedRecords = showAllRecords
    ? filteredRecords
    : filteredRecords.slice(0, INITIAL_VISIBLE_RECORDS);

  return (
    <Card>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold text-gray-900">
          {isLoading
            ? "Records"
            : `Records (${filteredRecords.length}${
                filteredRecords.length !== totalCount ? ` of ${totalCount}` : ""
              })`}
        </h2>
        {!isLoading && totalCount > 0 && (
          <Badge show={hasAnyFilter}>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onShowFiltersChange(!showFilters)}
              aria-label={`${showFilters ? "Hide" : "Show"} filters${
                hasAnyFilter ? " (active)" : ""
              }`}
            >
              {showFilters ? "Hide Filters" : "Filters"}
            </Button>
          </Badge>
        )}
      </div>

      {showFilters && totalCount > 0 && (
        <div className="mb-4 pb-4 border-b border-gray-200">
          <MatchupRecordsFilters
            filters={filters}
            onFilterChange={onFilterChange}
            onClearDeckFilters={onClearDeckFilters}
            onClearAllFilters={onClearAllFilters}
            hasAnyFilter={hasAnyFilter}
            hasAnyDeckFilter={hasAnyDeckFilter}
            pokemonGroups={pokemonGroups}
            formatOptions={formatOptions}
            latestSetOptions={latestSetOptions}
          />
        </div>
      )}

      {isLoading ? (
        <div aria-busy="true" className="space-y-4 loading-skeleton-delayed">
          <output className="sr-only">Loading matchup records...</output>
          {SKELETON_ROWS.map((row) => (
            <div
              key={row}
              className="border border-gray-200 rounded-lg p-4 animate-pulse"
            >
              <div className="flex justify-center items-center mb-3 gap-3">
                <div className="h-7 w-28 rounded-full bg-gray-200" />
                <div className="h-4 w-5 rounded bg-gray-100" />
                <div className="h-7 w-28 rounded-full bg-gray-200" />
              </div>
              <div className="flex justify-center items-center mb-3 gap-2">
                <div className="h-5 w-12 rounded-full bg-gray-200" />
                <div className="h-4 w-24 rounded bg-gray-100" />
                <div className="h-5 w-12 rounded bg-gray-100" />
              </div>
              <div className="flex justify-end">
                <div className="h-8 w-14 rounded bg-gray-100" />
              </div>
            </div>
          ))}
        </div>
      ) : totalCount === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">No matchup records yet.</p>
          <p className="text-sm text-gray-400">
            Add your first matchup record using the form on the left.
          </p>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">
            No records match the selected filters.
          </p>
          <Button size="sm" variant="secondary" onClick={onClearAllFilters}>
            Clear Filters
          </Button>
        </div>
      ) : (
        <>
          <div
            ref={recordsListRef}
            className="space-y-4 max-h-150 overflow-y-auto"
          >
            {displayedRecords.map((record) => (
              <div
                key={record.id}
                className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors"
              >
                <div className="flex justify-center items-start mb-3 gap-2">
                  <DeckPokemonBadge
                    primaryPokemon={record.userPrimaryPokemon}
                    secondaryPokemon={record.userSecondaryPokemon}
                  />
                  <span className="text-gray-400">vs</span>
                  <DeckPokemonBadge
                    primaryPokemon={record.opponentPrimaryPokemon}
                    secondaryPokemon={record.opponentSecondaryPokemon}
                  />
                </div>

                <div className="flex justify-center items-start mb-3 gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium uppercase ${getResultBadgeColour(
                      record.result
                    )}`}
                  >
                    {record.result}
                  </span>
                  <span className="text-xs text-gray-500">
                    {formatDate(record.createdAt)}
                  </span>
                  {record.format && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">
                      {record.format}
                    </span>
                  )}
                  {record.latestSet && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium uppercase bg-gray-100 text-gray-800">
                      {record.latestSet}
                    </span>
                  )}
                </div>

                {record.notes && (
                  <p className="text-sm text-gray-600">{record.notes}</p>
                )}

                <div className="flex justify-end">
                  <span
                    data-file-name-for-syncing
                    className="text-xs text-white"
                  >
                    {formatFileNameFromDateString(record.createdAt)}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onEdit(record)}
                  >
                    Edit
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {hasMoreRecords && !showAllRecords && (
            <div className="mt-4 text-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowAllRecords(true)}
              >
                Show More ({filteredRecords.length - INITIAL_VISIBLE_RECORDS}{" "}
                more records)
              </Button>
            </div>
          )}

          {hasMoreRecords && showAllRecords && (
            <div className="mt-4 text-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowAllRecords(false)}
              >
                Show Less
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
