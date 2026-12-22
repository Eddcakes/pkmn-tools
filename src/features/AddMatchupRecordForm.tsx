"use client";

import type { SubmitEvent } from "react";
import { useState } from "react";

import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { IconButton } from "@/components/IconButton";
import { CogIcon } from "@/components/Icons";
import type { SelectOption } from "@/components/Select";
import { MatchupRecordFields } from "@/features/MatchupRecordFields";
import type { MatchupPokemonGroups } from "@/utils/deckArchetype";
import {
  type CreateMatchupRecordInput,
  type MatchupRecord,
  type MatchupRecordDraft,
  validateMatchupRecordDraft
} from "@/utils/matchupRecords";

interface AddMatchupRecordFormProps {
  defaultFormat?: string;
  defaultSet?: string;
  pokemonGroups: MatchupPokemonGroups;
  formatOptions: SelectOption[];
  latestSetOptions: SelectOption[];
  onSaveRecord: (input: CreateMatchupRecordInput) => Promise<MatchupRecord>;
  onOpenSettings: () => void;
  onRecordSaved: () => void;
}

type AddMatchupRecordDraft = Omit<MatchupRecordDraft, "format" | "latestSet">;

const INITIAL_DRAFT: AddMatchupRecordDraft = {
  userPrimaryPokemon: "",
  userSecondaryPokemon: "",
  opponentPrimaryPokemon: "",
  opponentSecondaryPokemon: "",
  result: "",
  notes: ""
};

export function AddMatchupRecordForm({
  defaultFormat = "",
  defaultSet = "",
  pokemonGroups,
  formatOptions,
  latestSetOptions,
  onSaveRecord,
  onOpenSettings,
  onRecordSaved
}: AddMatchupRecordFormProps) {
  const [draft, setDraft] = useState<AddMatchupRecordDraft>(INITIAL_DRAFT);
  const [formatOverride, setFormatOverride] = useState<string | null>(null);
  const [latestSetOverride, setLatestSetOverride] = useState<string | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const effectiveDraft: MatchupRecordDraft = {
    ...draft,
    format: formatOverride === null ? defaultFormat : formatOverride,
    latestSet: latestSetOverride === null ? defaultSet : latestSetOverride
  };

  const handleFieldChange = (patch: Partial<MatchupRecordDraft>) => {
    const { format, latestSet, ...rest } = patch;
    if (format !== undefined) {
      setFormatOverride(format);
    }
    if (latestSet !== undefined) {
      setLatestSetOverride(latestSet);
    }
    if (Object.keys(rest).length > 0) {
      setDraft((current) => ({ ...current, ...rest }));
    }
  };

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validation = validateMatchupRecordDraft(effectiveDraft);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    setSaving(true);
    setError("");
    setSuccessMessage("");

    try {
      await onSaveRecord(validation.data);

      setDraft((current) => ({
        ...INITIAL_DRAFT,
        userPrimaryPokemon: current.userPrimaryPokemon,
        userSecondaryPokemon: current.userSecondaryPokemon
      }));
      setFormatOverride(null);
      setLatestSetOverride(null);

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
        <MatchupRecordFields
          idPrefix="add"
          draft={effectiveDraft}
          onChange={handleFieldChange}
          pokemonGroups={pokemonGroups}
          formatOptions={formatOptions}
          latestSetOptions={latestSetOptions}
          disabled={saving}
          showDefaultDescriptions
        />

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
