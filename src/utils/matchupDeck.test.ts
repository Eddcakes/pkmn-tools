import { describe, expect, it } from "vitest";

import {
  formatDeckArchetype,
  formatDeckDisplayLabel,
  normalizePokemonFilterValue,
  normalizePokemonValue,
  validateMatchupRecordDraft,
  validateSavedDeckDraft
} from "@/utils/matchupDeck";

describe("matchupDeck", () => {
  it("normalizes visible Pokémon slugs and labels case-insensitively", () => {
    expect(normalizePokemonValue("Charizard")).toBe("charizard");
    expect(normalizePokemonValue("  nidoran-f  ")).toBe("nidoran-f");
    expect(normalizePokemonValue("Nidoran♀")).toBe("nidoran-f");
    expect(normalizePokemonValue("   ")).toBe("");
    expect(normalizePokemonValue("not-a-pokemon")).toBeNull();
    expect(normalizePokemonFilterValue("not-a-pokemon")).toBe("");
    expect(normalizePokemonFilterValue(null)).toBe("");
  });

  it("formats canonical stored deck archetypes and UI display labels", () => {
    expect(formatDeckArchetype("Dragapult", "Dusknoir")).toBe(
      "dragapult + dusknoir"
    );
    expect(formatDeckArchetype("gardevoir", "")).toBe("gardevoir");
    expect(formatDeckArchetype("", "dusknoir")).toBe("");

    expect(formatDeckDisplayLabel("dragapult", "dusknoir")).toBe(
      "Dragapult + Dusknoir"
    );
    expect(formatDeckDisplayLabel("nidoran-f")).toBe("Nidoran♀");
    expect(formatDeckDisplayLabel(undefined, undefined, "Custom")).toBe(
      "Custom"
    );
  });

  it("validates and normalizes Matchup Record drafts", () => {
    expect(
      validateMatchupRecordDraft({
        userPrimaryPokemon: "",
        userSecondaryPokemon: "dusknoir",
        opponentPrimaryPokemon: "charizard",
        opponentSecondaryPokemon: "",
        result: "win",
        format: "",
        latestSet: "",
        notes: ""
      })
    ).toEqual({
      ok: false,
      error: "Please select a primary Pokemon for your deck"
    });

    expect(
      validateMatchupRecordDraft({
        userPrimaryPokemon: "dragapult",
        userSecondaryPokemon: "",
        opponentPrimaryPokemon: "charizard",
        opponentSecondaryPokemon: "",
        result: "win",
        format: "H-on",
        latestSet: "",
        notes: ""
      })
    ).toEqual({
      ok: false,
      error: "Please select latest set when format is selected"
    });

    expect(
      validateMatchupRecordDraft({
        userPrimaryPokemon: "Dragapult",
        userSecondaryPokemon: "Dusknoir",
        opponentPrimaryPokemon: "Charizard",
        opponentSecondaryPokemon: "",
        result: "win",
        format: " H-on ",
        latestSet: " PBL ",
        notes: " clean win "
      })
    ).toEqual({
      ok: true,
      data: {
        userArchetype: "dragapult + dusknoir",
        opponentArchetype: "charizard",
        userPrimaryPokemon: "dragapult",
        userSecondaryPokemon: "dusknoir",
        opponentPrimaryPokemon: "charizard",
        opponentSecondaryPokemon: undefined,
        result: "win",
        format: "H-on",
        latestSet: "PBL",
        notes: "clean win"
      }
    });
  });

  it("validates and normalizes Saved Deck drafts", () => {
    expect(
      validateSavedDeckDraft({
        label: "  ",
        deckList: "4 Dreepy TWM 128",
        primaryPokemon: "dragapult",
        secondaryPokemon: ""
      })
    ).toEqual({
      ok: false,
      error: "Please enter a label for the deck"
    });

    expect(
      validateSavedDeckDraft({
        label: "Pult Noir",
        deckList: "  ",
        primaryPokemon: "dragapult",
        secondaryPokemon: ""
      })
    ).toEqual({
      ok: false,
      error: "Please enter a deck list"
    });

    expect(
      validateSavedDeckDraft({
        label: "Pult Noir",
        deckList: "4 Dreepy TWM 128",
        primaryPokemon: "",
        secondaryPokemon: "dusknoir"
      })
    ).toEqual({
      ok: false,
      error: "Please select a deck primary Pokemon"
    });

    expect(
      validateSavedDeckDraft({
        label: " Pult Noir ",
        deckList: " 4 Dreepy TWM 128 ",
        primaryPokemon: "Dragapult",
        secondaryPokemon: "Dusknoir"
      })
    ).toEqual({
      ok: true,
      data: {
        label: "Pult Noir",
        deckList: "4 Dreepy TWM 128",
        primaryPokemon: "dragapult",
        secondaryPokemon: "dusknoir"
      }
    });
  });
});
