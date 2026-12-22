"use client";

import { ButtonGroup } from "@/components/ButtonGroup";
import { PkmnSelector } from "@/components/PkmnSelector";
import { Select, type SelectOption } from "@/components/Select";
import type { MatchupPokemonGroups } from "@/utils/deckArchetype";
import {
  MATCHUP_RESULT_OPTIONS,
  type MatchupRecordDraft
} from "@/utils/matchupRecords";

interface MatchupRecordFieldsProps {
  idPrefix: string;
  draft: MatchupRecordDraft;
  onChange: <K extends keyof MatchupRecordDraft>(
    field: K,
    value: MatchupRecordDraft[K]
  ) => void;
  pokemonGroups: MatchupPokemonGroups;
  formatOptions: SelectOption[];
  latestSetOptions: SelectOption[];
  disabled?: boolean;
  showDefaultDescriptions?: boolean;
}

export function MatchupRecordFields({
  idPrefix,
  draft,
  onChange,
  pokemonGroups,
  formatOptions,
  latestSetOptions,
  disabled = false,
  showDefaultDescriptions = false
}: MatchupRecordFieldsProps) {
  const resultLabelId = `${idPrefix}-result-label`;

  return (
    <>
      <div className="grid gap-2">
        <p className="block text-sm font-medium text-gray-700">Your Deck</p>
        <PkmnSelector
          id={`${idPrefix}-user-primary-pokemon`}
          name={`${idPrefix}UserPrimaryPokemon`}
          value={draft.userPrimaryPokemon}
          onChange={(value) => onChange("userPrimaryPokemon", value)}
          groups={pokemonGroups.userPrimary}
          label="Primary Pokemon"
          hideLabel
          placeholder="Choose primary Pokemon..."
          disabled={disabled}
          required
        />

        <PkmnSelector
          id={`${idPrefix}-user-secondary-pokemon`}
          name={`${idPrefix}UserSecondaryPokemon`}
          value={draft.userSecondaryPokemon}
          onChange={(value) => onChange("userSecondaryPokemon", value)}
          groups={pokemonGroups.userSecondary}
          label="Secondary Pokemon (Optional)"
          hideLabel
          placeholder="Choose secondary Pokemon..."
          disabled={disabled}
        />
      </div>

      <div className="grid gap-2">
        <p className="block text-sm font-medium text-gray-700">Opponent Deck</p>
        <PkmnSelector
          id={`${idPrefix}-opponent-primary-pokemon`}
          name={`${idPrefix}OpponentPrimaryPokemon`}
          value={draft.opponentPrimaryPokemon}
          onChange={(value) => onChange("opponentPrimaryPokemon", value)}
          groups={pokemonGroups.opponentPrimary}
          label="Primary Pokemon"
          hideLabel
          placeholder="Choose primary Pokemon..."
          disabled={disabled}
          required
        />

        <PkmnSelector
          id={`${idPrefix}-opponent-secondary-pokemon`}
          name={`${idPrefix}OpponentSecondaryPokemon`}
          value={draft.opponentSecondaryPokemon}
          onChange={(value) => onChange("opponentSecondaryPokemon", value)}
          groups={pokemonGroups.opponentSecondary}
          label="Secondary Pokemon (Optional)"
          hideLabel
          placeholder="Choose secondary Pokemon..."
          disabled={disabled}
        />
      </div>

      <div>
        <p
          id={resultLabelId}
          className="block text-sm font-medium text-gray-700 mb-2"
        >
          Result
        </p>
        <ButtonGroup
          id={`${idPrefix}-result`}
          name={`${idPrefix}Result`}
          ariaLabelledBy={resultLabelId}
          ariaLabel="Match result"
          className="mt-2"
          value={draft.result}
          onChange={(value) => onChange("result", value)}
          options={MATCHUP_RESULT_OPTIONS}
          disabled={disabled}
        />
      </div>

      <div>
        <Select
          id={`${idPrefix}-format`}
          label="Format (Optional)"
          value={draft.format}
          onChange={(value) => onChange("format", value)}
          options={formatOptions}
          placeholder="Select format..."
          disabled={disabled}
          description={
            showDefaultDescriptions
              ? "The default format can be set in settings."
              : undefined
          }
        />
      </div>

      <div>
        <Select
          id={`${idPrefix}-latest-set`}
          label="Latest Set"
          value={draft.latestSet}
          onChange={(value) => onChange("latestSet", value)}
          options={latestSetOptions}
          placeholder="Select latest set..."
          disabled={disabled}
          description={
            showDefaultDescriptions
              ? "The default latest set can be set in settings."
              : undefined
          }
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-notes`}
          className="block text-sm font-medium text-gray-700 mb-2"
        >
          Notes (Optional)
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          value={draft.notes}
          onChange={(event) => onChange("notes", event.target.value)}
          placeholder="Add any notes about the match..."
          disabled={disabled}
          rows={4}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
        />
      </div>
    </>
  );
}
