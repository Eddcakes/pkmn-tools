import { type SubmitEvent, useId, useState } from "react";

import type { UpdateMatchupRecordInput } from "@/stores/matchupRecordsStore";
import {
  normalizePokemonValue,
  validateMatchupRecordDraft
} from "@/utils/matchupDeck";

import { Button } from "../components/Button";
import { ButtonGroup } from "../components/ButtonGroup";
import { Modal } from "../components/Modal";
import { ModalFooter } from "../components/ModalFooter";
import {
  PkmnSelector,
  type PkmnSelectorGroup
} from "../components/PkmnSelector";
import { Select } from "../components/Select";
import {
  MATCHUP_RESULT_OPTIONS,
  type MatchupRecord,
  type MatchupResult
} from "../utils/matchupRecords";

interface EditMatchupRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
  record: MatchupRecord | null;
  userPrimaryGroups: PkmnSelectorGroup[];
  userSecondaryGroups: PkmnSelectorGroup[];
  opponentPrimaryGroups: PkmnSelectorGroup[];
  opponentSecondaryGroups: PkmnSelectorGroup[];
  formatOptions: string[];
  latestSetOptions: string[];
  onUpdateRecord: (
    id: string,
    updates: UpdateMatchupRecordInput
  ) => Promise<MatchupRecord | null>;
  onDeleteRecord?: (id: string) => Promise<boolean>;
}

export function EditMatchupRecordModal({
  isOpen,
  onClose,
  onUpdated,
  record,
  userPrimaryGroups,
  userSecondaryGroups,
  opponentPrimaryGroups,
  opponentSecondaryGroups,
  formatOptions,
  latestSetOptions,
  onUpdateRecord,
  onDeleteRecord
}: EditMatchupRecordModalProps) {
  const formId = useId();
  const [userPrimaryPokemon, setUserPrimaryPokemon] = useState(
    () => record?.userPrimaryPokemon ?? ""
  );
  const [userSecondaryPokemon, setUserSecondaryPokemon] = useState(
    () => record?.userSecondaryPokemon ?? ""
  );
  const [opponentPrimaryPokemon, setOpponentPrimaryPokemon] = useState(
    () => record?.opponentPrimaryPokemon ?? ""
  );
  const [opponentSecondaryPokemon, setOpponentSecondaryPokemon] = useState(
    () => record?.opponentSecondaryPokemon ?? ""
  );
  const [result, setResult] = useState<MatchupResult | "">(
    () => record?.result ?? ""
  );
  const [formatValue, setFormatValue] = useState(() => record?.format ?? "");
  const [latestSetValue, setLatestSetValue] = useState(
    () => record?.latestSet ?? ""
  );
  const [notes, setNotes] = useState(() => record?.notes || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");

  const handleDeckPokemonChange = (value: string, name?: string) => {
    const normalized = normalizePokemonValue(value);
    if (normalized === null) {
      return;
    }

    switch (name) {
      case "editUserPrimaryPokemon":
        setUserPrimaryPokemon(normalized);
        break;
      case "editUserSecondaryPokemon":
        setUserSecondaryPokemon(normalized);
        break;
      case "editOpponentPrimaryPokemon":
        setOpponentPrimaryPokemon(normalized);
        break;
      case "editOpponentSecondaryPokemon":
        setOpponentSecondaryPokemon(normalized);
        break;
      default:
        break;
    }
  };

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!record) return;

    const validation = validateMatchupRecordDraft({
      userPrimaryPokemon,
      userSecondaryPokemon,
      opponentPrimaryPokemon,
      opponentSecondaryPokemon,
      result,
      format: formatValue,
      latestSet: latestSetValue,
      notes
    });

    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const updatedRecord = await onUpdateRecord(record.id, validation.data);

      if (updatedRecord) {
        onUpdated();
        onClose();
      } else {
        setError("Failed to update record - record not found");
      }
    } catch (err) {
      console.error("Error updating matchup record:", err);
      setError("Failed to update record. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting && !isDeleting) {
      onClose();
    }
  };

  const handleDelete = async () => {
    if (!record || !onDeleteRecord) {
      return;
    }

    if (!window.confirm("Are you sure you want to delete this record?")) {
      return;
    }

    setIsDeleting(true);
    setError("");

    try {
      const deleted = await onDeleteRecord(record.id);
      if (deleted) {
        onClose();
      } else {
        setError("Failed to delete record. Please try again.");
      }
    } catch (deleteError) {
      console.error("Error deleting matchup record:", deleteError);
      setError("Failed to delete record. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isOpen || !record) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Edit Matchup Record"
      maxWidth="md"
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md">
            <p className="text-red-800 text-sm">{error}</p>
          </div>
        )}

        <div className="grid gap-2">
          <p className="block text-sm font-medium text-gray-700">Your Deck</p>
          <PkmnSelector
            id="edit-user-primary-pokemon"
            name="editUserPrimaryPokemon"
            value={userPrimaryPokemon}
            onChange={handleDeckPokemonChange}
            groups={userPrimaryGroups}
            label="Primary Pokemon"
            hideLabel
            placeholder="Choose primary Pokemon..."
            disabled={isSubmitting}
            required
          />
          <PkmnSelector
            id="edit-user-secondary-pokemon"
            name="editUserSecondaryPokemon"
            value={userSecondaryPokemon}
            onChange={handleDeckPokemonChange}
            groups={userSecondaryGroups}
            label="Secondary Pokemon (Optional)"
            hideLabel
            placeholder="Choose secondary Pokemon..."
            disabled={isSubmitting}
          />
        </div>

        <div className="grid gap-2">
          <p className="block text-sm font-medium text-gray-700">
            Opponent Deck
          </p>
          <PkmnSelector
            id="edit-opponent-primary-pokemon"
            name="editOpponentPrimaryPokemon"
            value={opponentPrimaryPokemon}
            onChange={handleDeckPokemonChange}
            groups={opponentPrimaryGroups}
            label="Primary Pokemon"
            hideLabel
            placeholder="Choose primary Pokemon..."
            disabled={isSubmitting}
            required
          />
          <PkmnSelector
            id="edit-opponent-secondary-pokemon"
            name="editOpponentSecondaryPokemon"
            value={opponentSecondaryPokemon}
            onChange={handleDeckPokemonChange}
            groups={opponentSecondaryGroups}
            label="Secondary Pokemon (Optional)"
            hideLabel
            placeholder="Choose secondary Pokemon..."
            disabled={isSubmitting}
          />
        </div>

        <div>
          <p
            id="edit-result-label"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Result
          </p>
          <ButtonGroup
            id="edit-result"
            name="editResult"
            ariaLabelledBy="edit-result-label"
            ariaLabel="Match result"
            className="mt-2"
            value={result}
            onChange={setResult}
            options={MATCHUP_RESULT_OPTIONS}
            disabled={isSubmitting}
          />
        </div>

        <div>
          <Select
            id="edit-format"
            label="Format (Optional)"
            value={formatValue}
            onChange={setFormatValue}
            options={formatOptions.map((formatOption) => ({
              value: formatOption,
              label: formatOption
            }))}
            placeholder="Select format..."
            disabled={isSubmitting}
          />
        </div>

        <div>
          <Select
            id="edit-latest-set"
            label="Latest Set"
            value={latestSetValue}
            onChange={setLatestSetValue}
            options={latestSetOptions.map((setOption) => ({
              value: setOption,
              label: setOption
            }))}
            placeholder="Select latest set..."
            disabled={isSubmitting}
          />
        </div>

        <div>
          <label
            htmlFor="edit-notes"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Notes (Optional)
          </label>
          <textarea
            id="edit-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add any notes about the match..."
            disabled={isSubmitting}
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
          />
        </div>
      </form>

      <ModalFooter>
        <Button
          type="button"
          variant="danger"
          onClick={handleDelete}
          disabled={isSubmitting || isDeleting || !onDeleteRecord}
        >
          {isDeleting ? "Deleting..." : "Delete"}
        </Button>
        <div className="flex gap-3 ml-auto">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isSubmitting || isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={
              isSubmitting ||
              isDeleting ||
              !userPrimaryPokemon.trim() ||
              !opponentPrimaryPokemon.trim() ||
              !result
            }
          >
            {isSubmitting ? "Updating..." : "Update Record"}
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  );
}
