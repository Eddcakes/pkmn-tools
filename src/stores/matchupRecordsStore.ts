import { normalizePokemonSlug } from "@/utils/deckArchetype";
import type { MatchupRecord, MatchupResult } from "@/utils/matchupRecords";

import {
  createReactiveValueStore,
  type KeyValueStorage
} from "./reactiveStorage";

export interface CreateMatchupRecordInput {
  result: MatchupResult;
  userPrimaryPokemon: string;
  userSecondaryPokemon?: string;
  opponentPrimaryPokemon: string;
  opponentSecondaryPokemon?: string;
  format?: string;
  latestSet?: string;
  notes?: string;
}

export interface UpdateMatchupRecordInput {
  userPrimaryPokemon?: string;
  userSecondaryPokemon?: string;
  opponentPrimaryPokemon?: string;
  opponentSecondaryPokemon?: string;
  format?: string;
  latestSet?: string;
  result?: MatchupResult;
  notes?: string;
}

export interface MatchupRecordRemoteAdapter {
  upsert: (record: MatchupRecord) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export interface MatchupRecordsStoreOptions {
  storage?: KeyValueStorage | null;
  now?: () => string;
  generateId?: () => string;
}

export const MATCHUP_RECORDS_STORAGE_KEY = "pokemon-matchup-records";

const EMPTY_RECORDS: MatchupRecord[] = [];

function defaultGenerateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function normalizeOptionalString(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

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

export function validateMatchupRecordDraft(
  draft: MatchupRecordDraft
): { ok: true; data: CreateMatchupRecordInput } | { ok: false; error: string } {
  const userPrimary = normalizePokemonSlug(draft.userPrimaryPokemon);
  if (!userPrimary) {
    return {
      ok: false,
      error: "Please select a primary Pokemon for your deck"
    };
  }

  const userSecondary = normalizePokemonSlug(draft.userSecondaryPokemon);
  if (draft.userSecondaryPokemon.trim() && !userSecondary) {
    return {
      ok: false,
      error: "Please select a valid secondary Pokemon for your deck"
    };
  }

  const opponentPrimary = normalizePokemonSlug(draft.opponentPrimaryPokemon);
  if (!opponentPrimary) {
    return {
      ok: false,
      error: "Please select a primary Pokemon for the opponent deck"
    };
  }

  const opponentSecondary = normalizePokemonSlug(
    draft.opponentSecondaryPokemon
  );
  if (draft.opponentSecondaryPokemon.trim() && !opponentSecondary) {
    return {
      ok: false,
      error: "Please select a valid secondary Pokemon for the opponent deck"
    };
  }

  if (!draft.result) {
    return { ok: false, error: "Please select match result" };
  }

  const format = normalizeOptionalString(draft.format);
  const latestSet = normalizeOptionalString(draft.latestSet);
  if (format && !latestSet) {
    return {
      ok: false,
      error: "Please select latest set when format is selected"
    };
  }

  return {
    ok: true,
    data: {
      userPrimaryPokemon: userPrimary,
      userSecondaryPokemon: userSecondary,
      opponentPrimaryPokemon: opponentPrimary,
      opponentSecondaryPokemon: opponentSecondary,
      result: draft.result,
      format,
      latestSet,
      notes: normalizeOptionalString(draft.notes)
    }
  };
}

export function normalizeMatchupRecord(record: MatchupRecord): MatchupRecord {
  return {
    id: record.id,
    userPrimaryPokemon: normalizePokemonSlug(record.userPrimaryPokemon) ?? "",
    userSecondaryPokemon: normalizePokemonSlug(record.userSecondaryPokemon),
    opponentPrimaryPokemon:
      normalizePokemonSlug(record.opponentPrimaryPokemon) ?? "",
    opponentSecondaryPokemon: normalizePokemonSlug(
      record.opponentSecondaryPokemon
    ),
    format: normalizeOptionalString(record.format),
    latestSet: normalizeOptionalString(record.latestSet),
    notes: normalizeOptionalString(record.notes),
    result: record.result,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt ?? record.createdAt
  };
}

function isValidResult(value: unknown): value is MatchupResult {
  return value === "win" || value === "loss" || value === "tie";
}

function parseStoredRecords(raw: string): MatchupRecord[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    return EMPTY_RECORDS;
  }

  return parsed
    .filter((entry): entry is MatchupRecord => {
      if (!entry || typeof entry !== "object") {
        return false;
      }

      const candidate = entry as Record<string, unknown>;
      return (
        typeof candidate.id === "string" &&
        typeof candidate.userPrimaryPokemon === "string" &&
        Boolean(normalizePokemonSlug(candidate.userPrimaryPokemon)) &&
        typeof candidate.opponentPrimaryPokemon === "string" &&
        Boolean(normalizePokemonSlug(candidate.opponentPrimaryPokemon)) &&
        isValidResult(candidate.result) &&
        typeof candidate.createdAt === "string"
      );
    })
    .map(normalizeMatchupRecord);
}

export function createMatchupRecordsStore(
  options: MatchupRecordsStoreOptions = {}
) {
  const now = options.now ?? (() => new Date().toISOString());
  const generateId = options.generateId ?? defaultGenerateId;

  const valueStore = createReactiveValueStore<MatchupRecord[]>({
    key: MATCHUP_RECORDS_STORAGE_KEY,
    storage: options.storage,
    fallback: EMPTY_RECORDS,
    parse: parseStoredRecords,
    errorLabel: "matchup records"
  });

  const create = async (
    input: CreateMatchupRecordInput,
    remote?: MatchupRecordRemoteAdapter
  ): Promise<MatchupRecord> => {
    const timestamp = now();
    const record = normalizeMatchupRecord({
      id: generateId(),
      userPrimaryPokemon: input.userPrimaryPokemon,
      userSecondaryPokemon: input.userSecondaryPokemon,
      opponentPrimaryPokemon: input.opponentPrimaryPokemon,
      opponentSecondaryPokemon: input.opponentSecondaryPokemon,
      format: input.format,
      latestSet: input.latestSet,
      result: input.result,
      notes: input.notes,
      createdAt: timestamp,
      updatedAt: timestamp
    });

    const previousRaw = valueStore.getRaw();
    const currentRecords = valueStore.getSnapshot();
    valueStore.write([...currentRecords, record]);

    if (remote) {
      try {
        await remote.upsert(record);
      } catch (error) {
        valueStore.restoreRaw(previousRaw);
        throw error;
      }
    }

    return record;
  };

  const update = async (
    id: string,
    updates: UpdateMatchupRecordInput,
    remote?: MatchupRecordRemoteAdapter,
    authoritativeRecord?: MatchupRecord
  ): Promise<MatchupRecord | null> => {
    const currentRecords = valueStore.getSnapshot();
    const existingIndex = currentRecords.findIndex(
      (record) => record.id === id
    );
    const baseRecord =
      authoritativeRecord ??
      (existingIndex !== -1 ? currentRecords[existingIndex] : undefined);

    if (!baseRecord) {
      return null;
    }

    const updatedRecord = normalizeMatchupRecord({
      ...baseRecord,
      ...updates,
      id,
      createdAt: baseRecord.createdAt,
      updatedAt: now()
    });

    const nextRecords =
      existingIndex !== -1
        ? currentRecords.map((record, index) =>
            index === existingIndex ? updatedRecord : record
          )
        : [...currentRecords, updatedRecord];

    const previousRaw = valueStore.getRaw();
    valueStore.write(nextRecords);

    if (remote) {
      try {
        await remote.upsert(updatedRecord);
      } catch (error) {
        valueStore.restoreRaw(previousRaw);
        throw error;
      }
    }

    return updatedRecord;
  };

  const remove = async (
    id: string,
    remote?: MatchupRecordRemoteAdapter
  ): Promise<boolean> => {
    const currentRecords = valueStore.getSnapshot();
    const nextRecords = currentRecords.filter((record) => record.id !== id);
    const existedLocally = nextRecords.length !== currentRecords.length;

    if (!existedLocally && !remote) {
      return false;
    }

    const previousRaw = valueStore.getRaw();
    if (existedLocally) {
      valueStore.write(nextRecords);
    }

    if (remote) {
      try {
        await remote.remove(id);
      } catch (error) {
        if (existedLocally) {
          valueStore.restoreRaw(previousRaw);
        }
        throw error;
      }
    }

    return true;
  };

  const replaceAll = (records: MatchupRecord[]): void => {
    valueStore.write(records.map(normalizeMatchupRecord));
  };

  return {
    getSnapshot: valueStore.getSnapshot,
    getServerSnapshot: valueStore.getServerSnapshot,
    subscribe: valueStore.subscribe,
    create,
    update,
    remove,
    replaceAll
  };
}

export type MatchupRecordsStore = ReturnType<typeof createMatchupRecordsStore>;

export const matchupRecordsStore = createMatchupRecordsStore();
