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
  category: CardCategory | "";
}

export interface ComparisonDeckInput {
  id: string;
  deckList: string;
}

export interface ComparisonCard {
  cardId: string;
  name: string;
  setCode: string;
  cardNumber: string;
  displayName: string;
  category: CardCategory | "";
  previewImageUrl: string | null;
  counts: Record<string, number>;
  countTiers: Record<string, CountDeviationTier>;
  isIdentical: boolean;
}

const VALID_CATEGORIES: readonly CardCategory[] = [
  "Pokémon",
  "Trainer",
  "Energy"
];

const CARD_LINE_PATTERN =
  /^(\d+)\s+(.+?)\s+([A-Z0-9][A-Z0-9-]*)\s+(\d+[a-zA-Z]*)$/;

function parseSectionHeader(line: string): CardCategory | "ignore" | null {
  if (/^\d+\s/.test(line) || !line.includes(":")) {
    return null;
  }

  const header = line.split(":")[0].trim().toLowerCase();
  if (header.includes("pokémon") || header.includes("pokemon")) {
    return "Pokémon";
  }
  if (header.includes("trainer")) {
    return "Trainer";
  }
  if (header.includes("energy")) {
    return "Energy";
  }
  if (header.startsWith("total")) {
    return "ignore";
  }

  return null;
}

export function getPreviewImageUrl(
  setCode: string,
  cardNumber: string
): string | null {
  const cleanSet = setCode.trim().toUpperCase();
  const cleanNumber = cardNumber.trim().replace(/[a-zA-Z]+$/, "");
  if (!cleanSet || !cleanNumber) {
    return null;
  }

  const paddedNumber = cleanNumber.padStart(3, "0");
  return `https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/${cleanSet}/${cleanSet}_${paddedNumber}_R_EN_LG.png`;
}

export function parseDeckList(deckListText: string): ParsedCard[] {
  const cards: ParsedCard[] = [];
  let currentSection: CardCategory | "" = "";
  let pendingLine = "";

  for (const rawLine of deckListText.split("\n")) {
    const trimmedLine = rawLine.trim();
    if (!trimmedLine) {
      pendingLine = "";
      continue;
    }

    const fullLine = pendingLine
      ? `${pendingLine} ${trimmedLine}`
      : trimmedLine;
    const section = parseSectionHeader(fullLine);
    if (section !== null) {
      if (section !== "ignore") {
        currentSection = section;
      }
      pendingLine = "";
      continue;
    }

    const match = fullLine.match(CARD_LINE_PATTERN);
    if (match) {
      const [, countStr, name, setCode, cardNumber] = match;
      cards.push({
        name: name.trim(),
        setCode: setCode.toUpperCase(),
        cardNumber,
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

function getCategoryOrder(category: CardCategory | ""): number {
  const index = VALID_CATEGORIES.indexOf(category as CardCategory);
  return index === -1 ? VALID_CATEGORIES.length : index;
}

export function buildDeckComparison(
  decks: ComparisonDeckInput[]
): ComparisonCard[] {
  const deckIds = decks.map((deck) => deck.id);
  const cardMap = new Map<
    string,
    Omit<ComparisonCard, "countTiers" | "isIdentical">
  >();

  for (const deck of decks) {
    for (const card of parseDeckList(deck.deckList)) {
      const cardId = `${card.name} ${card.setCode} ${card.cardNumber}`;
      let entry = cardMap.get(cardId);

      if (!entry) {
        entry = {
          cardId,
          name: card.name,
          setCode: card.setCode,
          cardNumber: card.cardNumber,
          displayName: `${card.name} (${card.setCode} ${card.cardNumber})`,
          category: card.category,
          previewImageUrl: getPreviewImageUrl(card.setCode, card.cardNumber),
          counts: {}
        };
        cardMap.set(cardId, entry);
      } else if (!entry.category && card.category) {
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

      const countTiers: Record<string, CountDeviationTier> = {};
      for (const id of deckIds) {
        countTiers[id] = getDeviationTier(
          entry.counts[id] ?? 0,
          average,
          range
        );
      }

      return {
        ...entry,
        countTiers,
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
