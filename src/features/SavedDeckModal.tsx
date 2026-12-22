"use client";

import { type SubmitEvent, useId, useState } from "react";

import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { ModalFooter } from "@/components/ModalFooter";
import { PkmnSelector } from "@/components/PkmnSelector";
import {
  type CreateSavedDeckInput,
  type SavedDeckDraft,
  validateSavedDeckDraft
} from "@/stores/userPersistence";

interface SavedDeckModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  submitLabel: string;
  submittingLabel: string;
  initialDraft?: Partial<SavedDeckDraft>;
  showDeckList?: boolean;
  onSubmit: (data: CreateSavedDeckInput) => Promise<void>;
}

const DECK_LIST_PLACEHOLDER = `Paste your deck list here...

Expected format:
Pokémon: 16
4 Munkidori TWM 95
3 Ralts SVI 84
2 Kirlia SVI 85

Trainer: 33
4 Professor's Research JTG 155
4 Iono PAL 185

Energy: 11
7 Psychic Energy SVE 13`;

function createInitialDraft(
  initialDraft?: Partial<SavedDeckDraft>
): SavedDeckDraft {
  return {
    label: initialDraft?.label ?? "",
    deckList: initialDraft?.deckList ?? "",
    primaryPokemon: initialDraft?.primaryPokemon ?? "",
    secondaryPokemon: initialDraft?.secondaryPokemon ?? ""
  };
}

export function SavedDeckModal({
  isOpen,
  onClose,
  title,
  submitLabel,
  submittingLabel,
  initialDraft,
  showDeckList = true,
  onSubmit
}: SavedDeckModalProps) {
  const idPrefix = useId();
  const formId = `${idPrefix}-form`;
  const labelId = `${idPrefix}-label`;
  const deckListId = `${idPrefix}-deck-list`;

  const [draft, setDraft] = useState<SavedDeckDraft>(() =>
    createInitialDraft(initialDraft)
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleClose = () => {
    if (!isSubmitting) {
      onClose();
    }
  };

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validation = validateSavedDeckDraft(draft);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      await onSubmit(validation.data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save deck");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      maxWidth={showDeckList ? "lg" : "md"}
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md">
            <p className="text-red-800 text-sm">{error}</p>
          </div>
        )}

        <div>
          <label
            htmlFor={labelId}
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Deck Label
          </label>
          <input
            id={labelId}
            type="text"
            value={draft.label}
            onChange={(event) =>
              setDraft((current) => ({ ...current, label: event.target.value }))
            }
            placeholder="Enter deck name..."
            disabled={isSubmitting}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
          />
        </div>

        <div className="grid gap-2">
          <p className="block text-sm font-medium text-gray-700">
            Deck Archetype
          </p>
          <PkmnSelector
            id={`${idPrefix}-primary-pokemon`}
            name="primaryPokemon"
            value={draft.primaryPokemon}
            onChange={(value) =>
              setDraft((current) => ({ ...current, primaryPokemon: value }))
            }
            label="Primary Pokemon"
            hideLabel
            placeholder="Choose primary Pokemon..."
            disabled={isSubmitting}
            required
          />
          <PkmnSelector
            id={`${idPrefix}-secondary-pokemon`}
            name="secondaryPokemon"
            value={draft.secondaryPokemon}
            onChange={(value) =>
              setDraft((current) => ({ ...current, secondaryPokemon: value }))
            }
            label="Secondary Pokemon (Optional)"
            hideLabel
            placeholder="Choose secondary Pokemon..."
            disabled={isSubmitting}
          />
        </div>

        {showDeckList && (
          <div>
            <label
              htmlFor={deckListId}
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Deck List
            </label>
            <textarea
              id={deckListId}
              value={draft.deckList}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  deckList: event.target.value
                }))
              }
              rows={12}
              placeholder={DECK_LIST_PLACEHOLDER}
              disabled={isSubmitting}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm disabled:opacity-50"
            />
          </div>
        )}
      </form>

      <ModalFooter>
        <Button
          type="button"
          variant="secondary"
          onClick={handleClose}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" form={formId} disabled={isSubmitting}>
          {isSubmitting ? submittingLabel : submitLabel}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
