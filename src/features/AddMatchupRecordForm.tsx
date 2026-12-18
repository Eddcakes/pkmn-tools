"use client";

import type { FormEvent } from "react";
import { useState } from "react";

import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { ButtonGroup, type ButtonGroupOption } from "@/components/ButtonGroup";
import { Card } from "@/components/Card";
import { IconButton } from "@/components/IconButton";
import { CogIcon } from "@/components/Icons";
import { PkmnSelector } from "@/components/PkmnSelector";
import { Select, type SelectOption } from "@/components/Select";
import {
  type MatchupPokemonGroups,
  normalizePokemonValue
} from "@/utils/matchupRecordFilters";
import type { MatchupRecord, MatchupResult } from "@/utils/matchupRecords";
import {
  addRecentArchetype,
  type MatchupSettings,
  updateRecentPokemonSettings
} from "@/utils/matchupSettings";

const RESULT_BUTTON_OPTIONS: ButtonGroupOption<MatchupResult>[] = [
  { value: "win", label: "W", ariaLabel: "Win" },
  { value: "loss", label: "L", ariaLabel: "Loss" },
  { value: "tie", label: "T", ariaLabel: "Tie" }
];

function buildDeckLabel(primaryPokemon: string, secondaryPokemon: string) {
  return [primaryPokemon, secondaryPokemon]
    .filter((value) => value.trim())
    .join(" + ");
}

function setNormalizedPokemon(
  value: string,
  setter: (nextValue: string) => void
) {
  const normalized = normalizePokemonValue(value);
  if (normalized !== null) {
    setter(normalized);
  }
}

interface AddMatchupRecordFormProps {
  settings: MatchupSettings;
  pokemonGroups: MatchupPokemonGroups;
  formatOptions: SelectOption[];
  latestSetOptions: SelectOption[];
  onSaveRecord: (
    userArchetype: string,
    opponentArchetype: string,
    result: MatchupResult,
    userPrimaryPokemon?: string,
    userSecondaryPokemon?: string,
    opponentPrimaryPokemon?: string,
    opponentSecondaryPokemon?: string,
    latestSet?: string,
    notes?: string,
    format?: string
  ) => Promise<MatchupRecord>;
  onSaveSettings: (settings: MatchupSettings) => Promise<void>;
  onOpenSettings: () => void;
  onRecordSaved: () => void;
}

export function AddMatchupRecordForm({
  settings,
  pokemonGroups,
  formatOptions,
  latestSetOptions,
  onSaveRecord,
  onSaveSettings,
  onOpenSettings,
  onRecordSaved
}: AddMatchupRecordFormProps) {
  const [userPrimaryPokemon, setUserPrimaryPokemon] = useState("");
  const [userSecondaryPokemon, setUserSecondaryPokemon] = useState("");
  const [opponentPrimaryPokemon, setOpponentPrimaryPokemon] = useState("");
  const [opponentSecondaryPokemon, setOpponentSecondaryPokemon] = useState("");
  const [result, setResult] = useState<MatchupResult | "">("");
  const [formatOverrideValue, setFormatOverrideValue] = useState<string | null>(
    null
  );
  const [latestSetOverrideValue, setLatestSetOverrideValue] = useState<
    string | null
  >(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const selectedFormatValue =
    formatOverrideValue === null
      ? (settings.defaultFormat ?? "")
      : formatOverrideValue;
  const selectedLatestSetValue =
    latestSetOverrideValue === null
      ? (settings.defaultSet ?? "")
      : latestSetOverrideValue;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const userArchetype = buildDeckLabel(
      userPrimaryPokemon,
      userSecondaryPokemon
    );
    const opponentArchetype = buildDeckLabel(
      opponentPrimaryPokemon,
      opponentSecondaryPokemon
    );

    if (!userArchetype) {
      setError("Please select at least one Pokemon for your deck");
      return;
    }

    if (!opponentArchetype) {
      setError("Please select at least one Pokemon for the opponent deck");
      return;
    }

    if (!result) {
      setError("Please select match result");
      return;
    }

    if (selectedFormatValue.trim() && !selectedLatestSetValue.trim()) {
      setError("Please select latest set when format is selected");
      return;
    }

    setSaving(true);
    setError("");
    setSuccessMessage("");

    try {
      await onSaveRecord(
        userArchetype,
        opponentArchetype,
        result,
        userPrimaryPokemon || undefined,
        userSecondaryPokemon || undefined,
        opponentPrimaryPokemon || undefined,
        opponentSecondaryPokemon || undefined,
        selectedLatestSetValue.trim() || undefined,
        notes.trim() || undefined,
        selectedFormatValue.trim() || undefined
      );

      addRecentArchetype(userArchetype);
      if (userArchetype.toLowerCase() !== opponentArchetype.toLowerCase()) {
        addRecentArchetype(opponentArchetype);
      }

      const settingsWithRecentPokemon = updateRecentPokemonSettings(settings, {
        userPrimary: userPrimaryPokemon,
        userSecondary: userSecondaryPokemon,
        opponentPrimary: opponentPrimaryPokemon,
        opponentSecondary: opponentSecondaryPokemon
      });
      try {
        await onSaveSettings(settingsWithRecentPokemon);
      } catch (settingsError) {
        console.error("Failed to save recent Pokemon settings:", settingsError);
      }

      setOpponentPrimaryPokemon("");
      setOpponentSecondaryPokemon("");
      setResult("");
      setFormatOverrideValue(null);
      setLatestSetOverrideValue(null);
      setNotes("");

      onRecordSaved();

      setSuccessMessage("Matchup record saved successfully!");
      setTimeout(() => setSuccessMessage(""), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save record");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="lg:sticky lg:top-8">
      <div className="flex justify-between mb-4">
        <h2 className="text-xl font-semibold text-gray-900">
          Add Matchup Record
        </h2>
        <IconButton
          aria-label="Quick settings for matchups"
          icon={<CogIcon />}
          size="sm"
          onClick={onOpenSettings}
        />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-2">
          <p className="block text-sm font-medium text-gray-700">Your Deck</p>
          <PkmnSelector
            id="user-primary-pokemon"
            name="userPrimaryPokemon"
            value={userPrimaryPokemon}
            onChange={(value) =>
              setNormalizedPokemon(value, setUserPrimaryPokemon)
            }
            groups={pokemonGroups.userPrimary}
            label="Primary Pokemon"
            hideLabel
            placeholder="Choose primary Pokemon..."
            disabled={saving}
            required
          />

          <PkmnSelector
            id="user-secondary-pokemon"
            name="userSecondaryPokemon"
            value={userSecondaryPokemon}
            onChange={(value) =>
              setNormalizedPokemon(value, setUserSecondaryPokemon)
            }
            groups={pokemonGroups.userSecondary}
            label="Secondary Pokemon (Optional)"
            hideLabel
            placeholder="Choose secondary Pokemon..."
            disabled={saving}
          />
        </div>

        <div className="grid gap-2">
          <p className="block text-sm font-medium text-gray-700">
            Opponent Deck
          </p>
          <PkmnSelector
            id="opponent-primary-pokemon"
            name="opponentPrimaryPokemon"
            value={opponentPrimaryPokemon}
            onChange={(value) =>
              setNormalizedPokemon(value, setOpponentPrimaryPokemon)
            }
            groups={pokemonGroups.opponentPrimary}
            label="Primary Pokemon"
            hideLabel
            placeholder="Choose primary Pokemon..."
            disabled={saving}
            required
          />

          <PkmnSelector
            id="opponent-secondary-pokemon"
            name="opponentSecondaryPokemon"
            value={opponentSecondaryPokemon}
            onChange={(value) =>
              setNormalizedPokemon(value, setOpponentSecondaryPokemon)
            }
            groups={pokemonGroups.opponentSecondary}
            label="Secondary Pokemon (Optional)"
            hideLabel
            placeholder="Choose secondary Pokemon..."
            disabled={saving}
          />
        </div>

        <div>
          <p
            id="result-label"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Result
          </p>
          <ButtonGroup
            id="result"
            name="result"
            ariaLabelledBy="result-label"
            ariaLabel="Match result"
            className="mt-2"
            value={result}
            onChange={setResult}
            options={RESULT_BUTTON_OPTIONS}
            disabled={saving}
          />
        </div>

        <div>
          <Select
            id="format"
            label="Format (Optional)"
            value={selectedFormatValue}
            onChange={setFormatOverrideValue}
            options={formatOptions}
            placeholder="Select format..."
            disabled={saving}
            description="The default format can be set in settings."
          />
        </div>

        <div>
          <Select
            id="latest-set"
            label="Latest Set"
            value={selectedLatestSetValue}
            onChange={setLatestSetOverrideValue}
            options={latestSetOptions}
            placeholder="Select latest set..."
            disabled={saving}
            description="The default latest set can be set in settings."
          />
        </div>

        <div>
          <label
            htmlFor="notes"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Notes (Optional)
          </label>
          <textarea
            id="notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Add any notes about the match..."
            disabled={saving}
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
          />
        </div>

        <Button type="submit" disabled={saving} className="w-full">
          {saving ? "Saving..." : "Save Record"}
        </Button>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md">
            <p className="text-red-800 text-sm">{error}</p>
          </div>
        )}

        {successMessage && (
          <Alert
            intent="success"
            dismissible
            onDismiss={() => setSuccessMessage("")}
          >
            {successMessage}
          </Alert>
        )}
      </form>
    </Card>
  );
}
