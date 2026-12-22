import { Button } from "@/components/Button";
import { PkmnSelector } from "@/components/PkmnSelector";
import { Select, type SelectOption } from "@/components/Select";
import type { MatchupPokemonGroups } from "@/utils/deckArchetype";
import type { MatchupRecordFilters } from "@/utils/matchupRecordFilters";

interface MatchupRecordsFiltersProps {
  filters: MatchupRecordFilters;
  onFilterChange: <K extends keyof MatchupRecordFilters>(
    key: K,
    value: string
  ) => void;
  onClearDeckFilters: () => void;
  onClearAllFilters: () => void;
  hasAnyFilter: boolean;
  hasAnyDeckFilter: boolean;
  pokemonGroups: MatchupPokemonGroups;
  formatOptions: SelectOption[];
  latestSetOptions: SelectOption[];
}

function resolveSelectState(value: string, options: SelectOption[]) {
  if (!value) {
    return { value: "", options };
  }

  const matched = options.find(
    (option) => option.value.toLowerCase() === value.toLowerCase()
  );
  if (matched) {
    return { value: matched.value, options };
  }

  // Keep unrecognized or still-loading URL values visible and clearable
  return {
    value,
    options: [{ value, label: value }, ...options]
  };
}

export function MatchupRecordsFilters({
  filters,
  onFilterChange,
  onClearDeckFilters,
  onClearAllFilters,
  hasAnyFilter,
  hasAnyDeckFilter,
  pokemonGroups,
  formatOptions,
  latestSetOptions
}: MatchupRecordsFiltersProps) {
  const resolvedFormat = resolveSelectState(filters.format, formatOptions);
  const resolvedLatestSet = resolveSelectState(filters.set, latestSetOptions);

  return (
    <div className="space-y-4">
      <div>
        <p className="block text-sm font-medium text-gray-700 mb-2">
          Your deck
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <PkmnSelector
            id="filter-user-primary-pokemon"
            name="filterUserPrimaryPokemon"
            label="Filter User Primary Pokemon"
            hideLabel
            value={filters.userPrimary}
            onChange={(value) => onFilterChange("userPrimary", value)}
            groups={pokemonGroups.userPrimary}
            placeholder="Filter primary Pokemon"
          />

          <PkmnSelector
            id="filter-user-secondary-pokemon"
            name="filterUserSecondaryPokemon"
            label="Filter User Secondary Pokemon"
            hideLabel
            value={filters.userSecondary}
            onChange={(value) => onFilterChange("userSecondary", value)}
            groups={pokemonGroups.userSecondary}
            placeholder="Filter secondary Pokemon"
          />
        </div>
      </div>

      <div>
        <p className="block text-sm font-medium text-gray-700 mb-2">
          Opponent Deck
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <PkmnSelector
            id="filter-opponent-primary-pokemon"
            name="filterOpponentPrimaryPokemon"
            label="Filter Opponent Primary Pokemon"
            hideLabel
            value={filters.opponentPrimary}
            onChange={(value) => onFilterChange("opponentPrimary", value)}
            groups={pokemonGroups.opponentPrimary}
            placeholder="Filter primary Pokemon"
          />

          <PkmnSelector
            id="filter-opponent-secondary-pokemon"
            name="filterOpponentSecondaryPokemon"
            label="Filter Opponent Secondary Pokemon"
            hideLabel
            value={filters.opponentSecondary}
            onChange={(value) => onFilterChange("opponentSecondary", value)}
            groups={pokemonGroups.opponentSecondary}
            placeholder="Filter secondary Pokemon"
          />
        </div>
      </div>

      {hasAnyDeckFilter && (
        <div>
          <Button size="sm" variant="secondary" onClick={onClearDeckFilters}>
            Clear Deck Filters
          </Button>
        </div>
      )}

      <div>
        <p className="block text-sm font-medium text-gray-700 mb-2">
          Meta and date
        </p>
        <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Select
            id="filter-format"
            label="Filter Format"
            value={resolvedFormat.value}
            onChange={(value) => onFilterChange("format", value)}
            options={resolvedFormat.options}
            placeholder="Select Format"
          />

          <Select
            id="filter-latest-set"
            label="Filter Latest Set"
            value={resolvedLatestSet.value}
            onChange={(value) => onFilterChange("set", value)}
            options={resolvedLatestSet.options}
            placeholder="Select Latest Set"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="filter-start-date"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Start date
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={filters.from}
              onChange={(event) => onFilterChange("from", event.target.value)}
              max={filters.to || undefined}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition-colors focus:border-transparent focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="filter-end-date"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              End date
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={filters.to}
              onChange={(event) => onFilterChange("to", event.target.value)}
              min={filters.from || undefined}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition-colors focus:border-transparent focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {hasAnyFilter && (
        <div>
          <Button size="sm" variant="secondary" onClick={onClearAllFilters}>
            Clear All Filters
          </Button>
        </div>
      )}
    </div>
  );
}
