import { getAuthUserId } from "@convex-dev/auth/server";
import { type Infer, v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import {
  getMatchupCatalogSnapshot,
  type MatchupCatalogSnapshot,
  normalizeOptionalFormatAndSetFromSnapshot
} from "../matchupCatalog";

export const MAX_SAVED_DECKS = 500;
export const MAX_MATCHUP_RECORDS = 1000;
const MAX_RECENT_POKEMON = 5;

const matchupResultValidator = v.union(
  v.literal("win"),
  v.literal("loss"),
  v.literal("tie")
);

export const savedDeckPayloadFields = {
  id: v.string(),
  label: v.string(),
  deckList: v.string(),
  primaryPokemon: v.string(),
  secondaryPokemon: v.optional(v.string()),
  createdAt: v.string(),
  updatedAt: v.string()
};

export const matchupRecordPayloadFields = {
  id: v.string(),
  userPrimaryPokemon: v.string(),
  userSecondaryPokemon: v.optional(v.string()),
  opponentPrimaryPokemon: v.string(),
  opponentSecondaryPokemon: v.optional(v.string()),
  format: v.optional(v.string()),
  latestSet: v.optional(v.string()),
  result: matchupResultValidator,
  notes: v.optional(v.string()),
  createdAt: v.string(),
  updatedAt: v.string()
};

export const matchupSettingsPayloadFields = {
  defaultFormat: v.optional(v.string()),
  defaultSet: v.optional(v.string()),
  recentUserPrimary: v.optional(v.array(v.string())),
  recentUserSecondary: v.optional(v.array(v.string())),
  recentOpponentPrimary: v.optional(v.array(v.string())),
  recentOpponentSecondary: v.optional(v.array(v.string()))
};

const savedDeckValidator = v.object(savedDeckPayloadFields);
const matchupRecordValidator = v.object(matchupRecordPayloadFields);
const matchupSettingsValidator = v.object(matchupSettingsPayloadFields);

export type SavedDeckDto = Infer<typeof savedDeckValidator>;
export type MatchupRecordDto = Infer<typeof matchupRecordValidator>;
export type MatchupSettingsDto = Infer<typeof matchupSettingsValidator>;

export interface SyncLocalDataArgs {
  localDecks: SavedDeckDto[];
  localRecords: MatchupRecordDto[];
  localSettings: MatchupSettingsDto;
}

type DbReadCtx = Pick<QueryCtx, "db"> | Pick<MutationCtx, "db">;
type DbWriteCtx = Pick<MutationCtx, "db">;

function parseTimestampMs(iso: string): number {
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function areFieldsEqual(
  existing: Record<string, unknown>,
  patch: Record<string, unknown>
): boolean {
  for (const [key, nextVal] of Object.entries(patch)) {
    const prevVal = existing[key];
    if (Array.isArray(nextVal)) {
      if (
        !Array.isArray(prevVal) ||
        prevVal.length !== nextVal.length ||
        nextVal.some((item, i) => prevVal[i] !== item)
      ) {
        return false;
      }
    } else if (prevVal !== nextVal) {
      return false;
    }
  }
  return true;
}

function normalizeRecentList(values?: string[]): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length >= MAX_RECENT_POKEMON) break;
  }

  return result;
}

function dedupeByNewest<T extends { id: string; updatedAt: string }>(
  items: T[]
): T[] {
  const byId = new Map<string, T>();
  for (const item of items) {
    const prev = byId.get(item.id);
    if (
      !prev ||
      parseTimestampMs(item.updatedAt) >= parseTimestampMs(prev.updatedAt)
    ) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values());
}

// Explicit optional keys on patch payloads ensure ctx.db.patch deletes fields set to undefined.
function savedDeckFields(deck: Omit<SavedDeckDto, "id" | "createdAt">) {
  return {
    label: deck.label,
    deckList: deck.deckList,
    primaryPokemon: deck.primaryPokemon,
    secondaryPokemon: deck.secondaryPokemon,
    updatedAt: deck.updatedAt
  };
}

function toSavedDeckDto(doc: Doc<"savedDecks">): SavedDeckDto {
  return {
    id: doc.clientId,
    ...savedDeckFields(doc),
    createdAt: doc.createdAt
  };
}

function matchupRecordFields(
  record: Omit<MatchupRecordDto, "id" | "createdAt">,
  catalog?: MatchupCatalogSnapshot
) {
  const { format, latestSet } = catalog
    ? normalizeOptionalFormatAndSetFromSnapshot(catalog, {
        format: record.format,
        latestSet: record.latestSet
      })
    : record;

  return {
    userPrimaryPokemon: record.userPrimaryPokemon,
    userSecondaryPokemon: record.userSecondaryPokemon,
    opponentPrimaryPokemon: record.opponentPrimaryPokemon,
    opponentSecondaryPokemon: record.opponentSecondaryPokemon,
    format,
    latestSet,
    result: record.result,
    notes: record.notes,
    updatedAt: record.updatedAt
  };
}

function toMatchupRecordDto(doc: Doc<"matchupRecords">): MatchupRecordDto {
  return {
    id: doc.clientId,
    ...matchupRecordFields(doc),
    createdAt: doc.createdAt
  };
}

function buildMatchupSettingsPatch(
  input: MatchupSettingsDto,
  existing: Doc<"matchupSettings"> | null,
  catalog: MatchupCatalogSnapshot,
  mode: "write" | "sync"
) {
  const { format: defaultFormat, latestSet: defaultSet } =
    normalizeOptionalFormatAndSetFromSnapshot(catalog, {
      format:
        mode === "sync"
          ? (existing?.defaultFormat ?? input.defaultFormat)
          : input.defaultFormat,
      latestSet:
        mode === "sync"
          ? (existing?.defaultSet ?? input.defaultSet)
          : input.defaultSet
    });

  const resolveRecent = (server?: string[], client?: string[]): string[] =>
    mode === "sync"
      ? normalizeRecentList([...(server ?? []), ...(client ?? [])])
      : normalizeRecentList(client !== undefined ? client : server);

  return {
    defaultFormat,
    defaultSet,
    recentUserPrimary: resolveRecent(
      existing?.recentUserPrimary,
      input.recentUserPrimary
    ),
    recentUserSecondary: resolveRecent(
      existing?.recentUserSecondary,
      input.recentUserSecondary
    ),
    recentOpponentPrimary: resolveRecent(
      existing?.recentOpponentPrimary,
      input.recentOpponentPrimary
    ),
    recentOpponentSecondary: resolveRecent(
      existing?.recentOpponentSecondary,
      input.recentOpponentSecondary
    )
  };
}

function findSavedDeck(ctx: DbReadCtx, userId: string, clientId: string) {
  return ctx.db
    .query("savedDecks")
    .withIndex("by_user_and_client_id", (q) =>
      q.eq("userId", userId).eq("clientId", clientId)
    )
    .first();
}

function findMatchupRecord(ctx: DbReadCtx, userId: string, clientId: string) {
  return ctx.db
    .query("matchupRecords")
    .withIndex("by_user_and_client_id", (q) =>
      q.eq("userId", userId).eq("clientId", clientId)
    )
    .first();
}

function findUserSettings(ctx: DbReadCtx, userId: string) {
  return ctx.db
    .query("matchupSettings")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .first();
}

async function writeSavedDeck(
  ctx: DbWriteCtx,
  userId: string,
  existing: Doc<"savedDecks"> | null,
  deck: SavedDeckDto,
  patch: ReturnType<typeof savedDeckFields>
) {
  if (existing) {
    await ctx.db.patch("savedDecks", existing._id, patch);
    return existing._id;
  }
  return ctx.db.insert("savedDecks", {
    userId,
    clientId: deck.id,
    ...patch,
    createdAt: deck.createdAt
  });
}

async function writeMatchupRecord(
  ctx: DbWriteCtx,
  userId: string,
  existing: Doc<"matchupRecords"> | null,
  record: MatchupRecordDto,
  patch: ReturnType<typeof matchupRecordFields>
) {
  if (existing) {
    await ctx.db.patch("matchupRecords", existing._id, patch);
    return existing._id;
  }
  return ctx.db.insert("matchupRecords", {
    userId,
    clientId: record.id,
    ...patch,
    createdAt: record.createdAt
  });
}

async function syncCollection<
  TServer extends { clientId: string; createdAt: string; updatedAt: string },
  TDto extends { id: string; createdAt: string; updatedAt: string },
  TPatch extends Omit<TDto, "id" | "createdAt">
>(options: {
  cap: number;
  localItems: TDto[];
  serverDocs: TServer[];
  toDto: (doc: TServer) => TDto;
  buildPatch: (item: TDto) => TPatch;
  findOnCap: (id: string) => Promise<TServer | null>;
  write: (
    existing: TServer | null,
    local: TDto,
    patch: TPatch
  ) => Promise<unknown>;
}): Promise<{ synced: number; items: TDto[] }> {
  const { cap, localItems, serverDocs, toDto, buildPatch, findOnCap, write } =
    options;

  const serverById = new Map(serverDocs.map((doc) => [doc.clientId, doc]));
  const merged = new Map(serverDocs.map((doc) => [doc.clientId, toDto(doc)]));
  const atCap = serverDocs.length >= cap;
  let synced = 0;

  for (const local of dedupeByNewest(localItems)) {
    const existing = serverById.get(local.id);
    const patch = buildPatch(local);

    if (existing) {
      const localMs = parseTimestampMs(local.updatedAt);
      const serverMs = parseTimestampMs(existing.updatedAt);
      if (
        localMs < serverMs ||
        (localMs === serverMs && areFieldsEqual(existing, patch))
      ) {
        continue;
      }
    }

    const target = existing ?? (atCap ? await findOnCap(local.id) : null);
    await write(target, local, patch);
    synced += 1;
    merged.set(local.id, {
      ...local,
      ...patch,
      createdAt: target?.createdAt ?? local.createdAt
    });
  }

  return { synced, items: Array.from(merged.values()) };
}

export async function requireAuthUserId(
  ctx: QueryCtx | MutationCtx
): Promise<string> {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("Not authenticated");
  return userId;
}

export async function listUserSavedDecks(
  ctx: DbReadCtx,
  userId: string
): Promise<SavedDeckDto[]> {
  const docs = await ctx.db
    .query("savedDecks")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .order("desc")
    .take(MAX_SAVED_DECKS);
  return docs.map(toSavedDeckDto);
}

export async function upsertSavedDeck(
  ctx: DbWriteCtx,
  userId: string,
  deck: SavedDeckDto
) {
  const existing = await findSavedDeck(ctx, userId, deck.id);
  return writeSavedDeck(ctx, userId, existing, deck, savedDeckFields(deck));
}

export async function removeSavedDeck(
  ctx: DbWriteCtx,
  userId: string,
  id: string
): Promise<void> {
  const existing = await findSavedDeck(ctx, userId, id);
  if (existing) await ctx.db.delete("savedDecks", existing._id);
}

export async function listUserMatchupRecords(
  ctx: DbReadCtx,
  userId: string
): Promise<MatchupRecordDto[]> {
  const docs = await ctx.db
    .query("matchupRecords")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .order("desc")
    .take(MAX_MATCHUP_RECORDS);
  return docs.map(toMatchupRecordDto);
}

export async function upsertMatchupRecord(
  ctx: DbWriteCtx,
  userId: string,
  record: MatchupRecordDto
) {
  const [catalog, existing] = await Promise.all([
    getMatchupCatalogSnapshot(ctx),
    findMatchupRecord(ctx, userId, record.id)
  ]);
  return writeMatchupRecord(
    ctx,
    userId,
    existing,
    record,
    matchupRecordFields(record, catalog)
  );
}

export async function removeMatchupRecord(
  ctx: DbWriteCtx,
  userId: string,
  id: string
): Promise<void> {
  const existing = await findMatchupRecord(ctx, userId, id);
  if (existing) await ctx.db.delete("matchupRecords", existing._id);
}

export async function getUserMatchupSettings(
  ctx: DbReadCtx,
  userId: string
): Promise<MatchupSettingsDto | null> {
  const doc = await findUserSettings(ctx, userId);
  if (!doc) return null;
  return {
    defaultFormat: doc.defaultFormat,
    defaultSet: doc.defaultSet,
    recentUserPrimary: doc.recentUserPrimary,
    recentUserSecondary: doc.recentUserSecondary,
    recentOpponentPrimary: doc.recentOpponentPrimary,
    recentOpponentSecondary: doc.recentOpponentSecondary
  };
}

export async function upsertMatchupSettings(
  ctx: DbWriteCtx,
  userId: string,
  input: MatchupSettingsDto
): Promise<void> {
  const [catalog, existing] = await Promise.all([
    getMatchupCatalogSnapshot(ctx),
    findUserSettings(ctx, userId)
  ]);
  const patch = buildMatchupSettingsPatch(input, existing, catalog, "write");

  if (existing) {
    await ctx.db.patch("matchupSettings", existing._id, patch);
  } else {
    await ctx.db.insert("matchupSettings", { userId, ...patch });
  }
}

export async function syncUserLocalData(
  ctx: DbWriteCtx,
  userId: string,
  args: SyncLocalDataArgs
) {
  const [serverDecks, serverRecords, serverSettings, catalog] =
    await Promise.all([
      ctx.db
        .query("savedDecks")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .order("desc")
        .take(MAX_SAVED_DECKS),
      ctx.db
        .query("matchupRecords")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .order("desc")
        .take(MAX_MATCHUP_RECORDS),
      findUserSettings(ctx, userId),
      getMatchupCatalogSnapshot(ctx)
    ]);

  const decksResult = await syncCollection({
    cap: MAX_SAVED_DECKS,
    localItems: args.localDecks,
    serverDocs: serverDecks,
    toDto: toSavedDeckDto,
    buildPatch: savedDeckFields,
    findOnCap: (id) => findSavedDeck(ctx, userId, id),
    write: (existing, local, patch) =>
      writeSavedDeck(ctx, userId, existing, local, patch)
  });

  const recordsResult = await syncCollection({
    cap: MAX_MATCHUP_RECORDS,
    localItems: args.localRecords,
    serverDocs: serverRecords,
    toDto: toMatchupRecordDto,
    buildPatch: (record) => matchupRecordFields(record, catalog),
    findOnCap: (id) => findMatchupRecord(ctx, userId, id),
    write: (existing, local, patch) =>
      writeMatchupRecord(ctx, userId, existing, local, patch)
  });

  const nextSettings = buildMatchupSettingsPatch(
    args.localSettings,
    serverSettings,
    catalog,
    "sync"
  );
  const settingsSynced =
    !serverSettings || !areFieldsEqual(serverSettings, nextSettings);

  if (settingsSynced) {
    if (serverSettings) {
      await ctx.db.patch("matchupSettings", serverSettings._id, nextSettings);
    } else {
      await ctx.db.insert("matchupSettings", { userId, ...nextSettings });
    }
  }

  return {
    decksSynced: decksResult.synced,
    recordsSynced: recordsResult.synced,
    settingsSynced,
    decks: decksResult.items,
    records: recordsResult.items,
    settings: nextSettings
  };
}
