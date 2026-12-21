import { describe, expect, it } from "vitest";

import {
  buildPokemonGroups,
  formatDeckDisplayLabel,
  normalizePokemonSlug
} from "@/utils/deckArchetype";

describe("deckArchetype", () => {
  it("resolves special labels to canonical slugs and guards prototype keys", () => {
    expect(normalizePokemonSlug("Nidoran♀")).toBe("nidoran-f");
    expect(normalizePokemonSlug("Raging Bolt")).toBe("raging-bolt");
    expect(normalizePokemonSlug("constructor")).toBeUndefined();

    expect(formatDeckDisplayLabel("raging-bolt", "ho-oh")).toBe(
      "Raging Bolt + Ho-Oh"
    );
    expect(formatDeckDisplayLabel("nidoran-f")).toBe("Nidoran♀");
  });

  it("deduplicates mixed-case recent entries and drops invalid slugs in selector groups", () => {
    const groups = buildPokemonGroups([
      " Dragapult ",
      "dragapult",
      "not-a-pokemon",
      "Raging-Bolt"
    ]);

    expect(groups[0]).toEqual({
      label: "Recent",
      options: [
        { value: "dragapult", label: "Dragapult" },
        { value: "raging-bolt", label: "Raging Bolt" }
      ]
    });
    expect(groups[1]?.label).toBe("All Pokemon");
  });
});
