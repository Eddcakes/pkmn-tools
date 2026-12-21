import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { mutation, query } from "./_generated/server";
import {
  listUserSavedDecks,
  removeSavedDeck,
  requireAuthUserId,
  savedDeckPayloadFields,
  upsertSavedDeck
} from "./model/userPersistence";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return listUserSavedDecks(ctx, userId);
  }
});

export const upsert = mutation({
  args: savedDeckPayloadFields,
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    return upsertSavedDeck(ctx, userId, args);
  }
});

export const remove = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    await removeSavedDeck(ctx, userId, args.id);
  }
});
