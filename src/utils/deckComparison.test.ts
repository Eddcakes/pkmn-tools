import { describe, expect, it } from "vitest";

import {
  buildDeckComparison,
  getPreviewImageUrl,
  parseDeckList
} from "@/utils/deckComparison";

describe("deckComparison", () => {
  it("constructs padded Limitless TCG preview image URLs and strips letter suffixes", () => {
    expect(getPreviewImageUrl("SVI", "86")).toBe(
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_086_R_EN_LG.png"
    );
    expect(getPreviewImageUrl("sv1", "86a")).toBe(
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SV1/SV1_086_R_EN_LG.png"
    );
    expect(getPreviewImageUrl("PR-SV", "53")).toBe(
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PR-SV/PR-SV_053_R_EN_LG.png"
    );
    expect(getPreviewImageUrl("", "86")).toBeNull();
    expect(getPreviewImageUrl("SVI", "abc")).toBeNull();
  });

  it("parses sections, wrapped lines, colons in card names, alphanumeric/hyphenated sets, and ignores totals", () => {
    const deckList = `
Pokémon: 5
4 Munkidori TWM 95
1 Mew ex PR-SV 53

Trainer: 3
1 Technical Machine: Evolution PAR 178
2 Professor's Research
Professor Turo SV1 189a

Energy: 7
7 Basic {P} Energy SVE 5

Total Cards: 15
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

  it("sums duplicate lines, sorts by category and name, attaches preview URLs, and computes identical flags and deviation tiers", () => {
    const rows = buildDeckComparison([
      {
        id: "1",
        deckList: `
Energy: 2
2 Psychic Energy SVE 13

Pokémon: 4
2 Munkidori TWM 95
2 Munkidori TWM 95

Trainer: 4
4 Iono PAL 185
`
      },
      {
        id: "2",
        deckList: `
Pokémon: 1
1 Munkidori TWM 95

Trainer: 4
4 Iono PAL 185
`
      },
      {
        id: "3",
        deckList: `
Pokémon: 2
2 Munkidori TWM 95

Trainer: 4
4 Iono PAL 185
`
      }
    ]);

    expect(rows.map((r) => `${r.category}:${r.displayName}`)).toEqual([
      "Pokémon:Munkidori (TWM 95)",
      "Trainer:Iono (PAL 185)",
      "Energy:Psychic Energy (SVE 13)"
    ]);

    const [munkidori, iono, energy] = rows;
    expect(munkidori.counts).toEqual({ "1": 4, "2": 1, "3": 2 });
    expect(munkidori.isIdentical).toBe(false);
    expect(munkidori.countTiers).toEqual({
      "1": "muchHigher",
      "2": "muchLower",
      "3": "lower"
    });
    expect(munkidori.previewImageUrl).toBe(
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/TWM/TWM_095_R_EN_LG.png"
    );

    expect(iono.counts).toEqual({ "1": 4, "2": 4, "3": 4 });
    expect(iono.isIdentical).toBe(true);
    expect(iono.countTiers).toEqual({ "1": "none", "2": "none", "3": "none" });

    expect(energy.counts).toEqual({ "1": 2 });
    expect(energy.isIdentical).toBe(false);
    expect(energy.countTiers).toEqual({
      "1": "muchHigher",
      "2": "none",
      "3": "none"
    });
  });

  it("handles empty or uncategorized decks cleanly", () => {
    expect(buildDeckComparison([{ id: "1", deckList: "" }])).toEqual([]);

    const rows = buildDeckComparison([
      { id: "1", deckList: "3 Ralts SVI 84\n4 Iono PAL 185" }
    ]);
    expect(rows.map((r) => r.displayName)).toEqual([
      "Iono (PAL 185)",
      "Ralts (SVI 84)"
    ]);
    expect(rows[0].isIdentical).toBe(true);
    expect(rows[0].countTiers).toEqual({ "1": "none" });
  });
});
