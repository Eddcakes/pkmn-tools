import { resolvePokemonSlots } from "@/utils/archetypePokemon";
import type { MatchupRecord, MatchupResult } from "@/utils/matchupRecords";

import {
  createReactiveValueStore,
  type KeyValueStorage
} from "./reactiveStorage";

export interface CreateMatchupRecordInput {
  userArchetype: string;
  opponentArchetype: string;
  result: MatchupResult;
  userPrimaryPokemon?: string;
  userSecondaryPokemon?: string;
  opponentPrimaryPokemon?: string;
  opponentSecondaryPokemon?: string;
  format?: string;
  latestSet?: string;
  notes?: string;
}

export interface UpdateMatchupRecordInput {
  userArchetype?: string;
  opponentArchetype?: string;
  userPrimaryPokemon?: string;
  userSecondaryPokemon?: string;
  opponentPrimaryPokemon?: string;
  opponentSecondaryPokemon?: string;
  format?: string;
  latestSet?: string;
  result?: MatchupResult;
  notes?: string;
}

export interface NormalizedMatchupRecordUpdate {
  userArchetype: string;
  opponentArchetype: string;
  userPrimaryPokemon?: string;
  userSecondaryPokemon?: string;
  opponentPrimaryPokemon?: string;
  opponentSecondaryPokemon?: string;
  format?: string;
  latestSet?: string;
  result: MatchupResult;
  notes?: string;
  updatedAt: string;
}

export interface MatchupRecordRemoteAdapter {
  upsert: (record: MatchupRecord) => Promise<void>;
  update: (id: string, updates: NormalizedMatchupRecordUpdate) => Promise<void>;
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

export function normalizeMatchupRecord(record: MatchupRecord): MatchupRecord {
  const userSlots = resolvePokemonSlots(
    record.userArchetype,
    record.userPrimaryPokemon,
    record.userSecondaryPokemon
  );
  const opponentSlots = resolvePokemonSlots(
    record.opponentArchetype,
    record.opponentPrimaryPokemon,
    record.opponentSecondaryPokemon
  );

  return {
    ...record,
    userPrimaryPokemon: userSlots.primaryPokemon,
    userSecondaryPokemon: userSlots.secondaryPokemon,
    opponentPrimaryPokemon: opponentSlots.primaryPokemon,
    opponentSecondaryPokemon: opponentSlots.secondaryPokemon,
    format: normalizeOptionalString(record.format),
    latestSet: normalizeOptionalString(record.latestSet),
    notes: normalizeOptionalString(record.notes),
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
        typeof candidate.userArchetype === "string" &&
        typeof candidate.opponentArchetype === "string" &&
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
      userArchetype: input.userArchetype.trim(),
      opponentArchetype: input.opponentArchetype.trim(),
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
        await remote.update(id, {
          userArchetype: updatedRecord.userArchetype,
          opponentArchetype: updatedRecord.opponentArchetype,
          userPrimaryPokemon: updatedRecord.userPrimaryPokemon,
          userSecondaryPokemon: updatedRecord.userSecondaryPokemon,
          opponentPrimaryPokemon: updatedRecord.opponentPrimaryPokemon,
          opponentSecondaryPokemon: updatedRecord.opponentSecondaryPokemon,
          format: updatedRecord.format,
          latestSet: updatedRecord.latestSet,
          result: updatedRecord.result,
          notes: updatedRecord.notes,
          updatedAt: updatedRecord.updatedAt ?? updatedRecord.createdAt
        });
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
