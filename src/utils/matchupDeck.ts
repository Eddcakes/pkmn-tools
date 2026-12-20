import type { CreateMatchupRecordInput } from "@/stores/matchupRecordsStore";
import type { CreateSavedDeckInput } from "@/stores/savedDecksStore";
import type { MatchupResult } from "@/utils/matchupRecords";
import { getPokemonLabel, POKEMON_VISIBLE_OPTIONS } from "@/utils/pokemon";

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface MatchupRecordDraft {
  userPrimaryPokemon: string;
  userSecondaryPokemon: string;
  opponentPrimaryPokemon: string;
  opponentSecondaryPokemon: string;
  result: MatchupResult | "";
  format: string;
  latestSet: string;
  notes: string;
}

export interface SavedDeckDraft {
  label: string;
  deckList: string;
  primaryPokemon: string;
  secondaryPokemon: string;
}

const VISIBLE_POKEMON_LOOKUP = new Map(
  POKEMON_VISIBLE_OPTIONS.flatMap((option) => [
    [option.value.toLowerCase(), option.value],
    [option.label.toLowerCase(), option.value]
  ])
);

export function normalizePokemonValue(value: string): string | null {
  const normalized = value.trim().toLowerCase();

  if (!normalized) {
    return "";
  }

  return VISIBLE_POKEMON_LOOKUP.get(normalized) ?? null;
}

export function normalizePokemonFilterValue(value: string | null): string {
  if (!value) {
    return "";
  }

  return normalizePokemonValue(value) ?? "";
}

export function normalizeStoredPokemonSlug(
  value?: string | null
): string | undefined {
  const trimmed = value?.trim().toLowerCase();
  return trimmed ? trimmed : undefined;
}

export function formatDeckArchetype(
  primaryPokemon?: string,
  secondaryPokemon?: string
): string {
  const primary = normalizeStoredPokemonSlug(primaryPokemon);
  if (!primary) {
    return "";
  }

  const secondary = normalizeStoredPokemonSlug(secondaryPokemon);
  return secondary ? `${primary} + ${secondary}` : primary;
}

export function formatDeckDisplayLabel(
  primaryPokemon?: string,
  secondaryPokemon?: string,
  fallback = ""
): string {
  const primary = normalizeStoredPokemonSlug(primaryPokemon);
  const secondary = normalizeStoredPokemonSlug(secondaryPokemon);

  const primaryLabel = primary ? (getPokemonLabel(primary) ?? primary) : "";
  if (!primaryLabel) {
    return fallback;
  }

  const secondaryLabel = secondary
    ? (getPokemonLabel(secondary) ?? secondary)
    : "";
  return secondaryLabel ? `${primaryLabel} + ${secondaryLabel}` : primaryLabel;
}

export function validateMatchupRecordDraft(
  draft: MatchupRecordDraft
): ValidationResult<CreateMatchupRecordInput> {
  const userPrimary = normalizePokemonValue(draft.userPrimaryPokemon);
  if (!userPrimary) {
    return {
      ok: false,
      error: "Please select a primary Pokemon for your deck"
    };
  }

  const userSecondary = normalizePokemonValue(draft.userSecondaryPokemon);
  if (userSecondary === null) {
    return {
      ok: false,
      error: "Please select a valid secondary Pokemon for your deck"
    };
  }

  const opponentPrimary = normalizePokemonValue(draft.opponentPrimaryPokemon);
  if (!opponentPrimary) {
    return {
      ok: false,
      error: "Please select a primary Pokemon for the opponent deck"
    };
  }

  const opponentSecondary = normalizePokemonValue(
    draft.opponentSecondaryPokemon
  );
  if (opponentSecondary === null) {
    return {
      ok: false,
      error: "Please select a valid secondary Pokemon for the opponent deck"
    };
  }

  if (!draft.result) {
    return {
      ok: false,
      error: "Please select match result"
    };
  }

  const format = draft.format.trim();
  const latestSet = draft.latestSet.trim();
  if (format && !latestSet) {
    return {
      ok: false,
      error: "Please select latest set when format is selected"
    };
  }

  return {
    ok: true,
    data: {
      userArchetype: formatDeckArchetype(userPrimary, userSecondary),
      opponentArchetype: formatDeckArchetype(
        opponentPrimary,
        opponentSecondary
      ),
      userPrimaryPokemon: userPrimary,
      userSecondaryPokemon: userSecondary || undefined,
      opponentPrimaryPokemon: opponentPrimary,
      opponentSecondaryPokemon: opponentSecondary || undefined,
      result: draft.result,
      format: format || undefined,
      latestSet: latestSet || undefined,
      notes: draft.notes.trim() || undefined
    }
  };
}

export function validateSavedDeckDraft(
  draft: SavedDeckDraft
): ValidationResult<CreateSavedDeckInput> {
  const label = draft.label.trim();
  if (!label) {
    return {
      ok: false,
      error: "Please enter a label for the deck"
    };
  }

  const deckList = draft.deckList.trim();
  if (!deckList) {
    return {
      ok: false,
      error: "Please enter a deck list"
    };
  }

  const primaryPokemon = normalizePokemonValue(draft.primaryPokemon);
  if (!primaryPokemon) {
    return {
      ok: false,
      error: "Please select a deck primary Pokemon"
    };
  }

  const secondaryPokemon = normalizePokemonValue(draft.secondaryPokemon);
  if (secondaryPokemon === null) {
    return {
      ok: false,
      error: "Please select a valid secondary Pokemon"
    };
  }

  return {
    ok: true,
    data: {
      label,
      deckList,
      primaryPokemon,
      secondaryPokemon: secondaryPokemon || undefined
    }
  };
}
