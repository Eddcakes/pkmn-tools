"use client";

import { useState } from "react";

import { Alert, Card, Link } from "@/components";
import { Button } from "@/components/Button";
import { PkmnSelector } from "@/components/PkmnSelector";
import { ComparisonTable } from "@/features/ComparisonTable";
import { LoadDeckModal } from "@/features/LoadDeckModal";
import { SavedDeckModal } from "@/features/SavedDeckModal";
import { useSavedDecks } from "@/hooks/useUserPersistence";
import type { SavedDeck } from "@/stores/userPersistence";
import { buildDeckComparison } from "@/utils/deckComparison";

const MAX_DECKS = 6;

interface DeckEntry {
  id: string;
  label: string;
  deckList: string;
  primaryPokemon: string;
  secondaryPokemon: string;
}

export default function ComparisonPage() {
  const {
    decks: savedDecks,
    saveDeck,
    isLoading: isSavedDecksLoading
  } = useSavedDecks();
  const [decks, setDecks] = useState<DeckEntry[]>([
    {
      id: "1",
      label: "Deck 1",
      deckList: "",
      primaryPokemon: "",
      secondaryPokemon: ""
    }
  ]);
  const [loadModalOpen, setLoadModalOpen] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);

  const comparisonData = buildDeckComparison(decks);
  const activeDeck = activeDeckId
    ? decks.find((d) => d.id === activeDeckId)
    : undefined;

  const addDeck = () => {
    if (decks.length < MAX_DECKS) {
      const newId = (
        Math.max(...decks.map((d) => parseInt(d.id, 10))) + 1
      ).toString();
      setDecks([
        ...decks,
        {
          id: newId,
          label: `Deck ${newId}`,
          deckList: "",
          primaryPokemon: "",
          secondaryPokemon: ""
        }
      ]);
    }
  };

  const removeDeck = (deckId: string) => {
    if (decks.length > 1) {
      setDecks(decks.filter((d) => d.id !== deckId));
    }
  };

  const updateDeck = (
    deckId: string,
    field: "label" | "deckList" | "primaryPokemon" | "secondaryPokemon",
    value: string
  ) => {
    setDecks(
      decks.map((d) => (d.id === deckId ? { ...d, [field]: value } : d))
    );
  };

  const handleLoadDeck = (savedDeck: SavedDeck) => {
    if (activeDeckId) {
      setDecks(
        decks.map((d) =>
          d.id === activeDeckId
            ? {
                ...d,
                label: savedDeck.label,
                deckList: savedDeck.deckList,
                primaryPokemon: savedDeck.primaryPokemon ?? "",
                secondaryPokemon: savedDeck.secondaryPokemon ?? ""
              }
            : d
        )
      );
    }
  };

  const handleSaveDeck = (deckId: string) => {
    const deck = decks.find((d) => d.id === deckId);
    if (deck) {
      setActiveDeckId(deckId);
      setSaveModalOpen(true);
    }
  };

  const handleLoadDeckClick = (deckId: string) => {
    setActiveDeckId(deckId);
    setLoadModalOpen(true);
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Pokémon Deck Comparison
        </h1>
      </div>

      <Alert className="mb-4">
        It is recommended either copy lists directly from{" "}
        <Link href="https://limitlesstcg.com/decks">Limitless</Link> or use the
        Limitless tool to{" "}
        <Link href="https://limitlesstcg.com/tools/imggen">
          reset cards to regular versions
        </Link>
      </Alert>

      <div className="flex flex-col gap-8">
        {/* Deck Input Section */}
        <div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {decks.map((deck) => (
              <Card key={deck.id}>
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor={`deckLabel-${deck.id}`}
                      className="block text-sm font-medium text-gray-700 mb-2"
                    >
                      Deck Label
                    </label>
                    <input
                      id={`deckLabel-${deck.id}`}
                      type="text"
                      value={deck.label}
                      onChange={(e) =>
                        updateDeck(deck.id, "label", e.target.value)
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div className="grid gap-2">
                    <p className="block text-sm font-medium text-gray-700">
                      Deck Archetype
                    </p>
                    <PkmnSelector
                      id={`deck-primary-pokemon-${deck.id}`}
                      name="primaryPokemon"
                      value={deck.primaryPokemon}
                      onChange={(value) =>
                        updateDeck(deck.id, "primaryPokemon", value)
                      }
                      label="Primary Pokemon"
                      hideLabel
                      placeholder="Choose primary Pokemon..."
                      required
                    />
                    <PkmnSelector
                      id={`deck-secondary-pokemon-${deck.id}`}
                      name="secondaryPokemon"
                      value={deck.secondaryPokemon}
                      onChange={(value) =>
                        updateDeck(deck.id, "secondaryPokemon", value)
                      }
                      label="Secondary Pokemon (Optional)"
                      hideLabel
                      placeholder="Choose secondary Pokemon..."
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`deckList-${deck.id}`}
                      className="block text-sm font-medium text-gray-700 mb-2"
                    >
                      Deck List
                    </label>
                    <textarea
                      id={`deckList-${deck.id}`}
                      value={deck.deckList}
                      onChange={(e) =>
                        updateDeck(deck.id, "deckList", e.target.value)
                      }
                      rows={12}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
                      placeholder={`Paste your deck list here...

Example format:
Pokémon: 16
4 Munkidori TWM 95
3 Ralts SVI 84
2 Kirlia SVI 85

Trainer: 33
4 Professor's Research JTG 155
4 Iono PAL 185

Energy: 11
7 Psychic Energy SVE 13`}
                    />
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleLoadDeckClick(deck.id)}
                    >
                      Load Deck
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleSaveDeck(deck.id)}
                      disabled={!deck.deckList.trim()}
                    >
                      Save Deck
                    </Button>
                  </div>
                </div>
                {decks.length > 1 && (
                  <Button
                    onClick={() => removeDeck(deck.id)}
                    variant="danger"
                    className="mt-4"
                  >
                    Remove Deck
                  </Button>
                )}
              </Card>
            ))}

            {decks.length < MAX_DECKS && (
              <Card className="flex flex-col items-center justify-center min-h-100 bg-gray-50">
                <div className="text-center space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-700 mb-2">
                      Add Another Deck
                    </h3>
                    <p className="text-sm text-gray-500">
                      Compare up to {MAX_DECKS} decks side by side
                    </p>
                  </div>
                  <div className="flex flex-col gap-3">
                    <Button onClick={addDeck}>
                      Add Deck ({decks.length}/{MAX_DECKS})
                    </Button>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>

        {comparisonData.length > 0 && (
          <ComparisonTable comparisonData={comparisonData} decks={decks} />
        )}
      </div>

      {/* Modals */}
      <LoadDeckModal
        key={
          loadModalOpen
            ? `load-deck-${activeDeckId ?? "none"}`
            : "load-deck-closed"
        }
        isOpen={loadModalOpen}
        onClose={() => setLoadModalOpen(false)}
        savedDecks={savedDecks}
        isLoading={isSavedDecksLoading}
        onLoadDeck={handleLoadDeck}
      />

      <SavedDeckModal
        key={
          saveModalOpen
            ? `save-deck-${activeDeckId ?? "none"}`
            : "save-deck-closed"
        }
        isOpen={saveModalOpen && activeDeck !== undefined}
        onClose={() => setSaveModalOpen(false)}
        title="Save Deck"
        submitLabel="Save Deck"
        submittingLabel="Saving..."
        showDeckList={false}
        initialDraft={
          activeDeck
            ? {
                label: activeDeck.label,
                deckList: activeDeck.deckList,
                primaryPokemon: activeDeck.primaryPokemon,
                secondaryPokemon: activeDeck.secondaryPokemon
              }
            : undefined
        }
        onSubmit={async (data) => {
          await saveDeck(data);
        }}
      />
    </div>
  );
}
