import { type SubmitEvent, useId, useState } from "react";

import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { ModalFooter } from "@/components/ModalFooter";
import type { SelectOption } from "@/components/Select";
import { MatchupRecordFields } from "@/features/MatchupRecordFields";
import type { MatchupPokemonGroups } from "@/utils/deckArchetype";
import {
  type MatchupRecord,
  type MatchupRecordDraft,
  type UpdateMatchupRecordInput,
  validateMatchupRecordDraft
} from "@/utils/matchupRecords";

interface EditMatchupRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
  record: MatchupRecord | null;
  pokemonGroups: MatchupPokemonGroups;
  formatOptions: SelectOption[];
  latestSetOptions: SelectOption[];
  onUpdateRecord: (
    id: string,
    updates: UpdateMatchupRecordInput
  ) => Promise<MatchupRecord | null>;
  onDeleteRecord?: (id: string) => Promise<boolean>;
}

function createDraftFromRecord(
  record: MatchupRecord | null
): MatchupRecordDraft {
  return {
    userPrimaryPokemon: record?.userPrimaryPokemon ?? "",
    userSecondaryPokemon: record?.userSecondaryPokemon ?? "",
    opponentPrimaryPokemon: record?.opponentPrimaryPokemon ?? "",
    opponentSecondaryPokemon: record?.opponentSecondaryPokemon ?? "",
    result: record?.result ?? "",
    format: record?.format ?? "",
    latestSet: record?.latestSet ?? "",
    notes: record?.notes ?? ""
  };
}

export function EditMatchupRecordModal({
  isOpen,
  onClose,
  onUpdated,
  record,
  pokemonGroups,
  formatOptions,
  latestSetOptions,
  onUpdateRecord,
  onDeleteRecord
}: EditMatchupRecordModalProps) {
  const formId = useId();
  const [draft, setDraft] = useState<MatchupRecordDraft>(() =>
    createDraftFromRecord(record)
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");

  const handleFieldChange = <K extends keyof MatchupRecordDraft>(
    field: K,
    value: MatchupRecordDraft[K]
  ) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!record) return;

    const validation = validateMatchupRecordDraft(draft);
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

        <MatchupRecordFields
          idPrefix="edit"
          draft={draft}
          onChange={handleFieldChange}
          pokemonGroups={pokemonGroups}
          formatOptions={formatOptions}
          latestSetOptions={latestSetOptions}
          disabled={isSubmitting || isDeleting}
        />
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
            disabled={isSubmitting || isDeleting}
          >
            {isSubmitting ? "Updating..." : "Update Record"}
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  );
}
