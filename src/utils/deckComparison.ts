export type CardCategory = "Pokémon" | "Trainer" | "Energy";

export type CountDeviationTier =
  | "muchLower"
  | "lower"
  | "average"
  | "higher"
  | "muchHigher"
  | "none";

export interface ParsedCard {
  name: string;
  setCode: string;
  cardNumber: string;
  count: number;
  category: CardCategory | null;
}

export interface ComparisonDeckInput {
  id: string;
  deckList: string;
}

export interface ComparisonCell {
  count: number;
  tier: CountDeviationTier;
}

export interface ComparisonCard {
  cardId: string;
  displayName: string;
  category: CardCategory | null;
  previewImageUrl: string | null;
  cells: Record<string, ComparisonCell>;
  isIdentical: boolean;
}

const VALID_CATEGORIES: readonly CardCategory[] = [
  "Pokémon",
  "Trainer",
  "Energy"
];

const CARD_LINE_PATTERN =
  /^(\d+)\s+(.+?)\s+([A-Z0-9][A-Z0-9-]*)\s+(\d+[a-zA-Z]*)$/;

function parseHeaderLine(
  line: string
): { kind: "section"; category: CardCategory } | { kind: "ignore" } | null {
  if (/^\d+\s/.test(line) || !line.includes(":")) {
    return null;
  }

  const header = line.split(":")[0].trim().toLowerCase();
  if (header.includes("pokémon") || header.includes("pokemon")) {
    return { kind: "section", category: "Pokémon" };
  }
  if (header.includes("trainer")) {
    return { kind: "section", category: "Trainer" };
  }
  if (header.includes("energy")) {
    return { kind: "section", category: "Energy" };
  }
  if (header.startsWith("total")) {
    return { kind: "ignore" };
  }

  return null;
}

function buildPreviewImageUrl(
  setCode: string,
  cardNumber: string
): string | null {
  const cleanNumber = cardNumber.trim().replace(/[a-zA-Z]+$/, "");
  if (!setCode || !/^\d+$/.test(cleanNumber)) {
    return null;
  }

  const paddedNumber = cleanNumber.padStart(3, "0");
  return `https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/${setCode}/${setCode}_${paddedNumber}_R_EN_LG.png`;
}

export function parseDeckList(deckListText: string): ParsedCard[] {
  const cards: ParsedCard[] = [];
  let currentSection: CardCategory | null = null;
  let pendingLine = "";

  for (const rawLine of deckListText.split("\n")) {
    const trimmedLine = rawLine.trim();
    if (!trimmedLine) {
      pendingLine = "";
      continue;
    }

    const header = parseHeaderLine(trimmedLine);
    if (header !== null) {
      if (header.kind === "section") {
        currentSection = header.category;
      }
      pendingLine = "";
      continue;
    }

    const fullLine = pendingLine
      ? `${pendingLine} ${trimmedLine}`
      : trimmedLine;
    const match = fullLine.match(CARD_LINE_PATTERN);
    if (match) {
      const [, countStr, name, setCode, cardNumber] = match;
      cards.push({
        name: name.trim(),
        setCode,
        cardNumber: cardNumber.toLowerCase(),
        count: Number.parseInt(countStr, 10),
        category: currentSection
      });
      pendingLine = "";
    } else {
      pendingLine = fullLine;
    }
  }

  return cards;
}

function getDeviationTier(
  count: number,
  average: number,
  range: number
): CountDeviationTier {
  if (count === 0 || average === 0 || range === 0) {
    return "none";
  }

  const normalizedDeviation = (count - average) / (range / 2);
  if (normalizedDeviation <= -0.6) return "muchLower";
  if (normalizedDeviation <= -0.2) return "lower";
  if (normalizedDeviation >= 0.6) return "muchHigher";
  if (normalizedDeviation >= 0.2) return "higher";
  return "average";
}

function getCategoryOrder(category: CardCategory | null): number {
  if (category === null) {
    return VALID_CATEGORIES.length;
  }

  return VALID_CATEGORIES.indexOf(category);
}

export function buildDeckComparison(
  decks: ComparisonDeckInput[]
): ComparisonCard[] {
  const deckIds = decks.map((deck) => deck.id);
  const cardMap = new Map<
    string,
    {
      cardId: string;
      displayName: string;
      category: CardCategory | null;
      previewImageUrl: string | null;
      counts: Record<string, number>;
    }
  >();

  for (const deck of decks) {
    for (const card of parseDeckList(deck.deckList)) {
      const cardId = `${card.name} ${card.setCode} ${card.cardNumber}`;
      let entry = cardMap.get(cardId);

      if (!entry) {
        entry = {
          cardId,
          displayName: `${card.name} (${card.setCode} ${card.cardNumber})`,
          category: card.category,
          previewImageUrl: buildPreviewImageUrl(card.setCode, card.cardNumber),
          counts: {}
        };
        cardMap.set(cardId, entry);
      } else if (entry.category === null && card.category !== null) {
        entry.category = card.category;
      }

      entry.counts[deck.id] = (entry.counts[deck.id] ?? 0) + card.count;
    }
  }

  return Array.from(cardMap.values())
    .map((entry): ComparisonCard => {
      const allCounts = deckIds.map((id) => entry.counts[id] ?? 0);
      const sum = allCounts.reduce((acc, value) => acc + value, 0);
      const average = allCounts.length > 0 ? sum / allCounts.length : 0;
      const min = allCounts.length > 0 ? Math.min(...allCounts) : 0;
      const max = allCounts.length > 0 ? Math.max(...allCounts) : 0;
      const range = max - min;

      const cells: Record<string, ComparisonCell> = {};
      for (const id of deckIds) {
        const count = entry.counts[id] ?? 0;
        cells[id] = {
          count,
          tier: getDeviationTier(count, average, range)
        };
      }

      return {
        cardId: entry.cardId,
        displayName: entry.displayName,
        category: entry.category,
        previewImageUrl: entry.previewImageUrl,
        cells,
        isIdentical:
          allCounts.length > 0 &&
          allCounts.every((value) => value === allCounts[0])
      };
    })
    .toSorted((a, b) => {
      const categoryDiff =
        getCategoryOrder(a.category) - getCategoryOrder(b.category);
      return categoryDiff !== 0
        ? categoryDiff
        : a.displayName.localeCompare(b.displayName);
    });
}
