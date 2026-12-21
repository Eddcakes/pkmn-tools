import { getAuthUserId } from "@convex-dev/auth/server";

import { mutation, query } from "./_generated/server";
import {
  getUserMatchupSettings,
  matchupSettingsPayloadFields,
  requireAuthUserId,
  upsertMatchupSettings
} from "./model/userPersistence";

export const get = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    return getUserMatchupSettings(ctx, userId);
  }
});

export const upsert = mutation({
  args: matchupSettingsPayloadFields,
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    await upsertMatchupSettings(ctx, userId, args);
  }
});
