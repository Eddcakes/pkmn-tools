"use client";

import { useSyncExternalStore } from "react";

import { createReactiveValueStore } from "@/stores/reactiveStorage";
import {
  isDeckFilterEqual,
  type MatchupDeckFilters
} from "@/utils/matchupRecordFilters";
import {
  buildMatchupChart,
  type MatchupRecord,
  type WinRateTier
} from "@/utils/matchupRecords";

interface MatchupChartProps {
  records: MatchupRecord[];
  activeDeckFilters: MatchupDeckFilters;
  onToggleCell?: (deck: MatchupDeckFilters, isCurrentlyActive: boolean) => void;
}

const WIN_RATE_COLORS: Record<WinRateTier, string> = {
  veryLow: "bg-red-200",
  low: "bg-red-100",
  belowAverage: "bg-rose-50",
  average: "bg-gray-50",
  aboveAverage: "bg-emerald-50",
  high: "bg-emerald-100",
  veryHigh: "bg-emerald-200",
  noData: "bg-gray-100"
};

const LEGEND_ITEMS: Array<{ label: string; tier: WinRateTier }> = [
  { label: "< 20%", tier: "veryLow" },
  { label: "20-35%", tier: "low" },
  { label: "35-45%", tier: "belowAverage" },
  { label: "45-55%", tier: "average" },
  { label: "55-65%", tier: "aboveAverage" },
  { label: "65-80%", tier: "high" },
  { label: "≥ 80%", tier: "veryHigh" },
  { label: "No Data", tier: "noData" }
];

const showCountsStore = createReactiveValueStore<boolean>({
  key: "matchup-chart-show-counts",
  fallback: true,
  parse: (raw) => raw === "true",
  serialize: String,
  errorLabel: "matchup chart show counts"
});

export function MatchupChart({
  records,
  activeDeckFilters,
  onToggleCell
}: MatchupChartProps) {
  const showCounts = useSyncExternalStore(
    showCountsStore.subscribe,
    showCountsStore.getSnapshot,
    showCountsStore.getServerSnapshot
  );

  const { columns, rows } = buildMatchupChart(records);

  if (rows.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
        <p className="text-gray-500">
          No matchup data yet. Add some matchup records to see the chart.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
      <div className="p-4 bg-gray-50 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900">
          Matchup Win Rate Chart
        </h3>
        <p className="text-sm text-gray-600 mt-1">
          Win rates for each archetype matchup (rows = your deck, columns =
          opponent deck)
        </p>
      </div>

      {/* Colour Legend */}
      <div className="p-4 bg-blue-50 border-b border-blue-200">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-sm font-medium text-blue-900">
            Win Rate Colour Legend:
          </span>
          <label className="inline-flex items-center gap-2 text-xs text-gray-700 select-none">
            <input
              type="checkbox"
              checked={showCounts}
              onChange={(event) => showCountsStore.write(event.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            Show counts (W-L-T)
          </label>
        </div>
        <div className="flex flex-wrap gap-3 text-xs">
          {LEGEND_ITEMS.map(({ label, tier }) => (
            <div key={tier} className="flex items-center gap-1">
              <div
                className={`w-4 h-4 ${WIN_RATE_COLORS[tier]} rounded border`}
              />
              <span className="text-gray-700">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Matchup Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider border-b border-r border-gray-200 sticky left-0 z-30 bg-gray-50 whitespace-nowrap">
                Your Deck ▼
              </th>
              {columns.map((column) => {
                const isActive = isDeckFilterEqual(
                  activeDeckFilters,
                  column.deckFilter
                );

                return (
                  <th
                    key={column.key}
                    className={`p-0 text-center text-xs tracking-wider border-b border-gray-200 min-w-25 ${
                      isActive
                        ? "bg-blue-50 text-blue-900 font-semibold shadow-[inset_0_3px_0_0_#2563eb]"
                        : "text-gray-500 font-medium"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onToggleCell?.(column.deckFilter, isActive)
                      }
                      aria-pressed={isActive}
                      aria-label={`${
                        isActive
                          ? "Clear opponent deck filter for"
                          : "Filter records by opponent deck"
                      } ${column.label}`}
                      className="flex w-full h-full items-center justify-center gap-1.5 px-4 py-3 tracking-wider cursor-pointer hover:bg-blue-50/60"
                    >
                      <span>{column.label}</span>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="text-blue-600 text-[11px] leading-none"
                        >
                          ×
                        </span>
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {rows.map((row, rowIndex) => {
              const isUserActive = isDeckFilterEqual(
                activeDeckFilters,
                row.deckFilter
              );

              return (
                <tr
                  key={row.key}
                  className={rowIndex % 2 === 0 ? "bg-white" : "bg-gray-50"}
                >
                  <td
                    className={`p-0 text-xs border-b border-r border-gray-200 sticky left-0 z-20 tracking-wider ${
                      isUserActive
                        ? "bg-blue-50 text-blue-950 font-semibold shadow-[inset_4px_0_0_0_#2563eb]"
                        : "bg-inherit text-gray-900 font-medium"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onToggleCell?.(row.deckFilter, isUserActive)
                      }
                      aria-pressed={isUserActive}
                      aria-label={`${
                        isUserActive
                          ? "Clear your deck filter for"
                          : "Filter records by your deck"
                      } ${row.label}`}
                      className="flex w-full h-full items-center justify-between gap-3 px-4 py-3 text-left tracking-wider cursor-pointer hover:bg-blue-50/60"
                    >
                      <span className="flex flex-col gap-0.5">
                        <span>{row.label}</span>
                        {showCounts && (
                          <span
                            className={`text-[11px] font-normal tabular-nums ${
                              isUserActive ? "text-blue-700" : "text-gray-500"
                            }`}
                          >
                            {row.totals.wins}-{row.totals.losses}-
                            {row.totals.ties}
                          </span>
                        )}
                      </span>
                      {isUserActive && (
                        <span
                          aria-hidden="true"
                          className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium bg-blue-100 text-blue-700"
                        >
                          ×
                        </span>
                      )}
                    </button>
                  </td>
                  {row.cells.map((cell) => {
                    const isActive =
                      cell.winRate !== null &&
                      isDeckFilterEqual(activeDeckFilters, cell.deckFilter);

                    return (
                      <td
                        key={cell.key}
                        className={`p-0 text-sm text-gray-900 text-center border-b border-gray-200 ${WIN_RATE_COLORS[cell.tier]} relative ${
                          isActive ? "ring-2 ring-inset ring-blue-500" : ""
                        }`}
                      >
                        {cell.winRate !== null ? (
                          <button
                            type="button"
                            onClick={() =>
                              onToggleCell?.(cell.deckFilter, isActive)
                            }
                            aria-pressed={isActive}
                            aria-label={`${
                              isActive
                                ? "Clear deck filters for"
                                : "Filter records for"
                            } ${row.label} vs ${cell.opponentLabel}`}
                            className="absolute inset-0 flex items-center justify-center px-4 py-3 cursor-pointer hover:bg-black/5"
                          >
                            <span
                              className={`absolute top-1 right-1 text-xs text-gray-500 transition-opacity ${
                                showCounts
                                  ? "opacity-100"
                                  : "opacity-0 pointer-events-none"
                              }`}
                            >
                              {cell.counts.wins}-{cell.counts.losses}-
                              {cell.counts.ties}
                            </span>
                            {cell.winRate.toFixed(2)}
                          </button>
                        ) : (
                          <div className="px-4 py-3">-</div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
