import { describe, expect, it } from "vitest";

import {
  buildPokemonGroups,
  formatDeckDisplayLabel,
  normalizePokemonSlug
} from "@/utils/deckArchetype";

describe("deckArchetype", () => {
  it("normalizes display names and special characters to canonical slugs", () => {
    expect(normalizePokemonSlug("Nidoran♀")).toBe("nidoran-f");
    expect(normalizePokemonSlug("Raging Bolt")).toBe("raging-bolt");
    expect(normalizePokemonSlug("not-a-pokemon")).toBeUndefined();
  });

  it("formats single and dual Pokemon deck display labels", () => {
    expect(formatDeckDisplayLabel("raging-bolt", "ho-oh")).toBe(
      "Raging Bolt + Ho-Oh"
    );
    expect(formatDeckDisplayLabel("nidoran-f")).toBe("Nidoran♀");
    expect(formatDeckDisplayLabel("not-a-pokemon", "ho-oh")).toBe("");
  });

  it("builds a deduplicated Recent group before All Pokemon and omits Recent when none are valid", () => {
    const groups = buildPokemonGroups([
      " Dragapult ",
      "dragapult",
      "not-a-pokemon",
      "Raging-Bolt"
    ]);

    expect(groups.map((g) => g.label)).toEqual(["Recent", "All Pokemon"]);
    expect(groups[0]?.options).toEqual([
      { value: "dragapult", label: "Dragapult" },
      { value: "raging-bolt", label: "Raging Bolt" }
    ]);

    expect(buildPokemonGroups(["not-a-pokemon"]).map((g) => g.label)).toEqual([
      "All Pokemon"
    ]);
  });
});
