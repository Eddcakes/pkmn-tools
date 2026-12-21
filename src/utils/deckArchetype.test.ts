import { describe, expect, it } from "vitest";

import {
  buildPokemonGroups,
  formatDeckArchetype,
  formatDeckDisplayLabel,
  getPokemonLabel,
  normalizePokemonSlug,
  POKEMON_VISIBLE_OPTIONS
} from "@/utils/deckArchetype";

describe("deckArchetype", () => {
  it("normalizes visible Pokémon slugs and labels case-insensitively", () => {
    expect(normalizePokemonSlug("Charizard")).toBe("charizard");
    expect(normalizePokemonSlug("  nidoran-f  ")).toBe("nidoran-f");
    expect(normalizePokemonSlug("Nidoran♀")).toBe("nidoran-f");
    expect(normalizePokemonSlug("Raging Bolt")).toBe("raging-bolt");
    expect(normalizePokemonSlug("   ")).toBeUndefined();
    expect(normalizePokemonSlug(null)).toBeUndefined();
    expect(normalizePokemonSlug("not-a-pokemon")).toBeUndefined();
    expect(getPokemonLabel("ho-oh")).toBe("Ho-Oh");
    expect(getPokemonLabel("constructor")).toBeUndefined();
  });

  it("formats canonical archetype keys and human display labels", () => {
    expect(formatDeckArchetype("Dragapult", "Dusknoir")).toBe(
      "dragapult + dusknoir"
    );
    expect(formatDeckArchetype("gardevoir", "")).toBe("gardevoir");
    expect(formatDeckArchetype("", "dusknoir")).toBe("");

    expect(formatDeckDisplayLabel("dragapult", "dusknoir")).toBe(
      "Dragapult + Dusknoir"
    );
    expect(formatDeckDisplayLabel("raging-bolt", "ho-oh")).toBe(
      "Raging Bolt + Ho-Oh"
    );
    expect(formatDeckDisplayLabel("nidoran-f")).toBe("Nidoran♀");
    expect(formatDeckDisplayLabel(undefined, undefined)).toBe("");
  });

  it("builds deduplicated recent and all-Pokémon selector groups from mixed-case inputs", () => {
    const groups = buildPokemonGroups([
      " Dragapult ",
      "dragapult",
      "not-a-pokemon",
      "Raging-Bolt"
    ]);

    expect(groups).toEqual([
      {
        label: "Recent",
        options: [
          { value: "dragapult", label: "Dragapult" },
          { value: "raging-bolt", label: "Raging Bolt" }
        ]
      },
      {
        label: "All Pokemon",
        options: POKEMON_VISIBLE_OPTIONS
      }
    ]);

    expect(buildPokemonGroups([])).toEqual([
      { label: "All Pokemon", options: POKEMON_VISIBLE_OPTIONS }
    ]);
  });
});
