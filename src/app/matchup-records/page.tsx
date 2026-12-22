"use client";

import { Suspense, useMemo, useRef, useState } from "react";

import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { AddMatchupRecordForm } from "@/features/AddMatchupRecordForm";
import { EditMatchupRecordModal } from "@/features/EditMatchupRecordModal";
import { MatchupChart } from "@/features/MatchupChart";
import { MatchupRecordsList } from "@/features/MatchupRecordsList";
import { MatchupSettingsModal } from "@/features/MatchupSettingsModal";
import { useMatchupCatalog } from "@/hooks/useMatchupCatalog";
import { useMatchupRecordFilters } from "@/hooks/useMatchupRecordFilters";
import {
  useMatchupRecords,
  useMatchupSettings
} from "@/hooks/useUserPersistence";
import { saveMatchupRecordWithRecents } from "@/stores/userPersistence";
import {
  buildPokemonGroups,
  type MatchupPokemonGroups
} from "@/utils/deckArchetype";
import {
  filterMatchupRecords,
  type MatchupDeckFilters
} from "@/utils/matchupRecordFilters";
import type {
  CreateMatchupRecordInput,
  MatchupRecord
} from "@/utils/matchupRecords";

function MatchupRecordsPageContent() {
  const {
    records,
    saveRecord,
    updateRecord,
    deleteRecord,
    isLoading: isRecordsLoading
  } = useMatchupRecords();
  const { settings, saveSettings } = useMatchupSettings();
  const { formatOptions, latestSetOptions } = useMatchupCatalog();
  const {
    filters,
    hasAnyFilter,
    hasAnyDeckFilter,
    setFilter,
    toggleDeckFilter,
    clearDeckFilters,
    clearAllFilters
  } = useMatchupRecordFilters();

  const [showFilters, setShowFilters] = useState(false);
  const [showAddRecordForm, setShowAddRecordForm] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [recordToEdit, setRecordToEdit] = useState<MatchupRecord | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    intent: "success" | "error";
    text: string;
  } | null>(null);
  const recordsListRef = useRef<HTMLDivElement>(null);

  const showTransientStatus = (intent: "success" | "error", text: string) => {
    setStatusMessage({ intent, text });
    if (intent === "success") {
      setTimeout(() => {
        setStatusMessage((current) =>
          current?.text === text ? null : current
        );
      }, 3000);
    }
  };

  const pokemonGroups = useMemo<MatchupPokemonGroups>(
    () => ({
      userPrimary: buildPokemonGroups(settings.recentUserPrimary),
      userSecondary: buildPokemonGroups(settings.recentUserSecondary),
      opponentPrimary: buildPokemonGroups(settings.recentOpponentPrimary),
      opponentSecondary: buildPokemonGroups(settings.recentOpponentSecondary)
    }),
    [
      settings.recentUserPrimary,
      settings.recentUserSecondary,
      settings.recentOpponentPrimary,
      settings.recentOpponentSecondary
    ]
  );

  const filteredRecords = useMemo(
    () => filterMatchupRecords(records, filters),
    [records, filters]
  );

  const handleSaveRecord = (input: CreateMatchupRecordInput) =>
    saveMatchupRecordWithRecents({
      input,
      settings,
      saveRecord,
      saveSettings
    });

  const handleRecordSaved = () => {
    setShowAddRecordForm(false);
    recordsListRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEdit = (record: MatchupRecord) => {
    setRecordToEdit(record);
    setEditModalOpen(true);
  };

  const handleEditUpdated = () => {
    showTransientStatus("success", "Record updated successfully!");
  };

  const handleDelete = async (id: string): Promise<boolean> => {
    try {
      await deleteRecord(id);
      showTransientStatus("success", "Record deleted successfully!");
      return true;
    } catch (err) {
      showTransientStatus(
        "error",
        err instanceof Error ? err.message : "Failed to delete record"
      );
      return false;
    }
  };

  const handleToggleChartCell = (deck: MatchupDeckFilters) => {
    if (toggleDeckFilter(deck)) {
      setShowFilters(true);
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="mb-8 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-gray-900">Matchup Records</h1>
        <Button
          className="lg:hidden"
          size="sm"
          onClick={() => setShowAddRecordForm((current) => !current)}
        >
          {showAddRecordForm ? "Hide Form" : "Add Record"}
        </Button>
      </div>

      {statusMessage && (
        <div className="mb-6">
          <Alert
            intent={statusMessage.intent}
            dismissible
            onDismiss={() => setStatusMessage(null)}
          >
            {statusMessage.text}
          </Alert>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form Section */}
        <div
          className={`lg:col-span-1 ${showAddRecordForm ? "block" : "hidden"} lg:block`}
        >
          <AddMatchupRecordForm
            defaultFormat={settings.defaultFormat}
            defaultSet={settings.defaultSet}
            pokemonGroups={pokemonGroups}
            formatOptions={formatOptions}
            latestSetOptions={latestSetOptions}
            onSaveRecord={handleSaveRecord}
            onOpenSettings={() => setSettingsModalOpen(true)}
            onRecordSaved={handleRecordSaved}
          />
        </div>

        {/* Records & Filters Section */}
        <div className="lg:col-span-2">
          <MatchupRecordsList
            isLoading={isRecordsLoading}
            totalCount={records.length}
            filteredRecords={filteredRecords}
            filters={filters}
            hasAnyFilter={hasAnyFilter}
            hasAnyDeckFilter={hasAnyDeckFilter}
            showFilters={showFilters}
            onShowFiltersChange={setShowFilters}
            onFilterChange={(key, value) => setFilter(key, value)}
            onClearDeckFilters={() => clearDeckFilters()}
            onClearAllFilters={() => clearAllFilters()}
            pokemonGroups={pokemonGroups}
            formatOptions={formatOptions}
            latestSetOptions={latestSetOptions}
            recordsListRef={recordsListRef}
            onEdit={handleEdit}
          />
        </div>
      </div>

      {/* Matchup Chart Section */}
      {filteredRecords.length > 0 && (
        <div className="mt-8">
          <MatchupChart
            records={filteredRecords}
            activeDeckFilters={filters}
            onToggleCell={handleToggleChartCell}
          />
        </div>
      )}

      {/* Settings Modal */}
      <MatchupSettingsModal
        key={settingsModalOpen ? "settings-open" : "settings-closed"}
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        settings={settings}
        formatOptions={formatOptions}
        latestSetOptions={latestSetOptions}
        onSaveSettings={saveSettings}
      />

      {/* Edit Record Modal */}
      <EditMatchupRecordModal
        key={
          editModalOpen
            ? `edit-record-${recordToEdit?.id ?? "none"}`
            : "edit-record-closed"
        }
        isOpen={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
          setRecordToEdit(null);
        }}
        onUpdated={handleEditUpdated}
        record={recordToEdit}
        pokemonGroups={pokemonGroups}
        formatOptions={formatOptions}
        latestSetOptions={latestSetOptions}
        onUpdateRecord={updateRecord}
        onDeleteRecord={handleDelete}
      />
    </div>
  );
}

function MatchupRecordsPageFallback() {
  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="mb-8 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-gray-900">Matchup Records</h1>
      </div>
    </div>
  );
}

export default function MatchupRecordsPage() {
  return (
    <Suspense fallback={<MatchupRecordsPageFallback />}>
      <MatchupRecordsPageContent />
    </Suspense>
  );
}
