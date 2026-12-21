import { v } from "convex/values";

import { mutation } from "./_generated/server";
import {
  matchupRecordPayloadFields,
  matchupSettingsPayloadFields,
  requireAuthUserId,
  savedDeckPayloadFields,
  syncUserLocalData
} from "./model/userPersistence";

export const syncOnLogin = mutation({
  args: {
    localDecks: v.array(v.object(savedDeckPayloadFields)),
    localRecords: v.array(v.object(matchupRecordPayloadFields)),
    localSettings: v.object(matchupSettingsPayloadFields)
  },
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    return syncUserLocalData(ctx, userId, args);
  }
});
