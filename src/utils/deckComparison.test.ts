import { describe, expect, it } from "vitest";

import { buildDeckComparison, parseDeckList } from "@/utils/deckComparison";

describe("deckComparison", () => {
  it("parses sections, wrapped lines, colons, alphanumeric/hyphenated sets, and headers after unmatched lines", () => {
    const deckList = `
Pokémon: 5
4 Munkidori TWM 95
1 Mew ex PR-SV 53
4 Unmatched Line Without Blank Before Header
Trainer: 3
1 Technical Machine: Evolution PAR 178
2 Professor's Research
Professor Turo SV1 189A
Unmatched Trailing Note
Total Cards: 15

Energy: 7
7 Basic {P} Energy SVE 5
`;

    expect(parseDeckList(deckList)).toEqual([
      {
        name: "Munkidori",
        setCode: "TWM",
        cardNumber: "95",
        count: 4,
        category: "Pokémon"
      },
      {
        name: "Mew ex",
        setCode: "PR-SV",
        cardNumber: "53",
        count: 1,
        category: "Pokémon"
      },
      {
        name: "Technical Machine: Evolution",
        setCode: "PAR",
        cardNumber: "178",
        count: 1,
        category: "Trainer"
      },
      {
        name: "Professor's Research Professor Turo",
        setCode: "SV1",
        cardNumber: "189a",
        count: 2,
        category: "Trainer"
      },
      {
        name: "Basic {P} Energy",
        setCode: "SVE",
        cardNumber: "5",
        count: 7,
        category: "Energy"
      }
    ]);
  });

  it("merges duplicate and case-variant lines and orders categories with uncategorized last", () => {
    const rows = buildDeckComparison([
      {
        id: "1",
        deckList: `
1 Uncategorized Card SVI 12

Energy: 2
2 Psychic Energy SVE 13

Pokémon: 4
2 Gardevoir ex SV1 86a
2 Gardevoir ex SV1 86A

Trainer: 4
4 Iono PAL 185
`
      }
    ]);

    expect(rows.map((r) => `${r.category ?? "None"}:${r.displayName}`)).toEqual(
      [
        "Pokémon:Gardevoir ex (SV1 86a)",
        "Trainer:Iono (PAL 185)",
        "Energy:Psychic Energy (SVE 13)",
        "None:Uncategorized Card (SVI 12)"
      ]
    );
    expect(rows[0].cells["1"].count).toBe(4);
  });

  it("builds zero-padded preview image URLs with letter suffixes stripped", () => {
    const rows = buildDeckComparison([
      {
        id: "1",
        deckList: `
4 Gardevoir ex SV1 86a
4 Iono PAL 185
`
      }
    ]);

    expect(rows.map((r) => r.previewImageUrl)).toEqual([
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SV1/SV1_086_R_EN_LG.png",
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_185_R_EN_LG.png"
    ]);
  });

  it("computes deviation tiers across decks and marks identical or absent counts as none", () => {
    expect(buildDeckComparison([{ id: "1", deckList: "" }])).toEqual([]);

    const rows = buildDeckComparison([
      {
        id: "1",
        deckList: "4 Gardevoir ex SV1 86\n4 Iono PAL 185\n2 Mew SVI 1"
      },
      { id: "2", deckList: "3 Gardevoir ex SV1 86\n4 Iono PAL 185" },
      { id: "3", deckList: "2 Gardevoir ex SV1 86\n4 Iono PAL 185" },
      { id: "4", deckList: "1 Gardevoir ex SV1 86\n4 Iono PAL 185" },
      { id: "5", deckList: "2 Gardevoir ex SV1 86\n4 Iono PAL 185" }
    ]);

    const byName = new Map(rows.map((r) => [r.displayName, r]));

    expect(byName.get("Gardevoir ex (SV1 86)")).toMatchObject({
      isIdentical: false,
      cells: {
        "1": { count: 4, tier: "muchHigher" },
        "2": { count: 3, tier: "higher" },
        "3": { count: 2, tier: "lower" },
        "4": { count: 1, tier: "muchLower" },
        "5": { count: 2, tier: "lower" }
      }
    });

    expect(byName.get("Iono (PAL 185)")).toMatchObject({
      isIdentical: true,
      cells: {
        "1": { count: 4, tier: "none" },
        "2": { count: 4, tier: "none" },
        "3": { count: 4, tier: "none" },
        "4": { count: 4, tier: "none" },
        "5": { count: 4, tier: "none" }
      }
    });

    expect(byName.get("Mew (SVI 1)")).toMatchObject({
      isIdentical: false,
      cells: {
        "1": { count: 2, tier: "muchHigher" },
        "2": { count: 0, tier: "none" }
      }
    });

    // Symmetric counts [4, 2, 0] give deck 2 an exact average tier.
    const [ralts] = buildDeckComparison([
      { id: "1", deckList: "4 Ralts SVI 84" },
      { id: "2", deckList: "2 Ralts SVI 84" },
      { id: "3", deckList: "" }
    ]);
    expect(ralts.cells).toEqual({
      "1": { count: 4, tier: "muchHigher" },
      "2": { count: 2, tier: "average" },
      "3": { count: 0, tier: "none" }
    });
  });
});
