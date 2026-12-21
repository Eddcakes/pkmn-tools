import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { mutation, query } from "./_generated/server";
import {
  listUserMatchupRecords,
  matchupRecordPayloadFields,
  removeMatchupRecord,
  requireAuthUserId,
  upsertMatchupRecord
} from "./model/userPersistence";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return listUserMatchupRecords(ctx, userId);
  }
});

export const upsert = mutation({
  args: matchupRecordPayloadFields,
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    return upsertMatchupRecord(ctx, userId, args);
  }
});

export const remove = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    await removeMatchupRecord(ctx, userId, args.id);
  }
});
