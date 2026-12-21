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

  it("sums duplicate and case-variant suffix lines, sorts categories with uncategorized last, attaches preview URLs, and computes all deviation tiers", () => {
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
      },
      {
        id: "2",
        deckList: `
Pokémon: 3
3 Gardevoir ex SV1 86a

Trainer: 4
4 Iono PAL 185
`
      },
      {
        id: "3",
        deckList: `
Pokémon: 2
2 Gardevoir ex SV1 86a

Trainer: 4
4 Iono PAL 185
`
      },
      {
        id: "4",
        deckList: `
Pokémon: 1
1 Gardevoir ex SV1 86a

Trainer: 4
4 Iono PAL 185
`
      },
      {
        id: "5",
        deckList: `
Pokémon: 2
2 Gardevoir ex SV1 86a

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

    // Gardevoir counts: [4, 3, 2, 1, 2], avg = 2.4, range/2 = 1.5
    // normalized deviations: +1.07 (muchHigher), +0.40 (higher), -0.27 (lower), -0.93 (muchLower), -0.27 (lower)
    const [gardevoir, iono, energy] = rows;
    expect(gardevoir.isIdentical).toBe(false);
    expect(gardevoir.previewImageUrl).toBe(
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SV1/SV1_086_R_EN_LG.png"
    );
    expect(gardevoir.cells).toEqual({
      "1": { count: 4, tier: "muchHigher" },
      "2": { count: 3, tier: "higher" },
      "3": { count: 2, tier: "lower" },
      "4": { count: 1, tier: "muchLower" },
      "5": { count: 2, tier: "lower" }
    });

    expect(iono.isIdentical).toBe(true);
    expect(iono.cells["1"]).toEqual({ count: 4, tier: "none" });
    expect(iono.previewImageUrl).toBe(
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_185_R_EN_LG.png"
    );

    expect(energy.isIdentical).toBe(false);
    expect(energy.cells["1"]).toEqual({ count: 2, tier: "muchHigher" });
    expect(energy.cells["2"]).toEqual({ count: 0, tier: "none" });
  });

  it("computes the average tier and handles empty or single decks cleanly", () => {
    expect(buildDeckComparison([{ id: "1", deckList: "" }])).toEqual([]);

    // Counts: [4, 2, 0] -> avg = 2, range/2 = 2 -> deck 2 has deviation 0 (average)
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
    expect(ralts.previewImageUrl).toBe(
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_084_R_EN_LG.png"
    );
  });
});
