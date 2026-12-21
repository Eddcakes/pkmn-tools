import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { useState } from "react";

import { Alert } from "@/components";
import { PreviewCard } from "@/components/PreviewCard";
import type {
  ComparisonCard,
  CountDeviationTier
} from "@/utils/deckComparison";

const COUNT_COLORS: Record<CountDeviationTier, string> = {
  muchLower: "bg-rose-100",
  lower: "bg-rose-50",
  average: "",
  higher: "bg-emerald-50",
  muchHigher: "bg-emerald-100",
  none: ""
};

const LEGEND_ITEMS = [
  { label: "Much Lower", swatch: COUNT_COLORS.muchLower },
  { label: "Lower", swatch: COUNT_COLORS.lower },
  { label: "Average", swatch: "bg-gray-200" },
  { label: "Higher", swatch: COUNT_COLORS.higher },
  { label: "Much Higher", swatch: COUNT_COLORS.muchHigher }
];

interface DeckInfo {
  id: string;
  label: string;
}

interface ComparisonTableProps {
  comparisonData: ComparisonCard[];
  decks: DeckInfo[];
}

export function ComparisonTable({
  comparisonData,
  decks
}: ComparisonTableProps) {
  const [highlightDifferences, setHighlightDifferences] = useState(false);
  const [hideIdenticalRows, setHideIdenticalRows] = useState(false);

  const visibleRows = hideIdenticalRows
    ? comparisonData.filter((item) => !item.isIdentical)
    : comparisonData;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Card Comparison</h2>
        <div className="flex gap-6">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={highlightDifferences}
              onChange={(e) => setHighlightDifferences(e.target.checked)}
              className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 focus:ring-2"
            />
            <span className="text-sm font-medium text-gray-700">
              Highlight Differences
            </span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={hideIdenticalRows}
              onChange={(e) => setHideIdenticalRows(e.target.checked)}
              className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 focus:ring-2"
            />
            <span className="text-sm font-medium text-gray-700">
              Hide Identical Rows
            </span>
          </label>
        </div>
      </div>

      {highlightDifferences && (
        <Alert className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm font-medium text-blue-900">
              Colour Legend:
            </span>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            {LEGEND_ITEMS.map(({ label, swatch }) => (
              <div key={label} className="flex items-center gap-1">
                <div className={`w-4 h-4 ${swatch} rounded border`} />
                <span className="text-gray-700">{label}</span>
              </div>
            ))}
          </div>
        </Alert>
      )}

      <BaseTooltip.Provider delay={300}>
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-200">
                    Card Name
                  </th>
                  {decks.map((deck) => (
                    <th
                      key={deck.id}
                      className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-200"
                    >
                      {deck.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {visibleRows.map((item, index) => (
                  <tr
                    key={item.cardId}
                    className={index % 2 === 0 ? "bg-white" : "bg-gray-50"}
                  >
                    <td
                      aria-label={item.displayName}
                      className="px-6 py-4 text-sm text-gray-900 border-b border-gray-200"
                    >
                      <PreviewCard
                        cardName={item.displayName}
                        imageUrl={item.previewImageUrl}
                      >
                        <span className="hover:text-blue-600 hover:underline transition-colors">
                          {item.displayName}
                        </span>
                      </PreviewCard>
                    </td>
                    {decks.map((deck) => {
                      const cell = item.cells[deck.id];
                      const count = cell?.count ?? 0;
                      const colorClass = highlightDifferences
                        ? COUNT_COLORS[cell?.tier ?? "none"]
                        : "";

                      return (
                        <td
                          key={deck.id}
                          className={`px-6 py-4 text-sm text-gray-900 text-center border-b border-gray-200 ${colorClass}`}
                        >
                          {count || ""}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </BaseTooltip.Provider>
    </div>
  );
}
