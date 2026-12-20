import type { MatchupRecord } from "@/utils/matchupRecords";

import type { MatchupRecordsStore } from "./matchupRecordsStore";
import type {
  MatchupSettings,
  MatchupSettingsStore
} from "./matchupSettingsStore";
import type { SavedDeck, SavedDecksStore } from "./savedDecksStore";

export interface LoginSyncPayload {
  localDecks: SavedDeck[];
  localRecords: Array<MatchupRecord & { updatedAt: string }>;
  localSettings: MatchupSettings;
}

export interface LoginSyncResult {
  decks: SavedDeck[];
  records: MatchupRecord[];
  settings: Partial<MatchupSettings>;
}

export interface RunLoginSyncOptions {
  recordsStore: MatchupRecordsStore;
  settingsStore: MatchupSettingsStore;
  decksStore: SavedDecksStore;
  syncRemote: (payload: LoginSyncPayload) => Promise<LoginSyncResult>;
}

export async function runLoginSync({
  recordsStore,
  settingsStore,
  decksStore,
  syncRemote
}: RunLoginSyncOptions): Promise<LoginSyncResult> {
  const localDecks = decksStore.getSnapshot();
  const localRecords = recordsStore.getSnapshot();
  const localSettings = settingsStore.getSnapshot();

  const result = await syncRemote({
    localDecks,
    localRecords: localRecords.map((record) => ({
      ...record,
      updatedAt: record.updatedAt ?? record.createdAt
    })),
    localSettings
  });

  decksStore.replaceAll(result.decks);
  recordsStore.replaceAll(result.records);
  settingsStore.replace({
    defaultFormat: result.settings.defaultFormat,
    defaultSet: result.settings.defaultSet,
    recentUserPrimary:
      result.settings.recentUserPrimary ?? localSettings.recentUserPrimary,
    recentUserSecondary:
      result.settings.recentUserSecondary ?? localSettings.recentUserSecondary,
    recentOpponentPrimary:
      result.settings.recentOpponentPrimary ??
      localSettings.recentOpponentPrimary,
    recentOpponentSecondary:
      result.settings.recentOpponentSecondary ??
      localSettings.recentOpponentSecondary
  });

  return result;
}
