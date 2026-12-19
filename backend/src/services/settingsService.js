import Setting from '../models/Setting.js';
import { DEFAULT_SETTINGS } from '../config/constants.js';
import { env } from '../config/env.js';

let cache = null;
let cacheTime = 0;
const CACHE_TTL_MS = 30 * 1000;

export const settingsService = {
  async getAll() {
    if (cache && Date.now() - cacheTime < CACHE_TTL_MS) {
      return cache;
    }
    const docs = await Setting.find({}).lean();
    const merged = {
      ...DEFAULT_SETTINGS,
      listingExpiryDays: env.listingExpiryDays,
      matchMinScore: env.matchMinScore,
    };
    for (const d of docs) {
      merged[d.key] = d.value;
    }
    cache = merged;
    cacheTime = Date.now();
    return merged;
  },

  async get(key) {
    const all = await this.getAll();
    return all[key];
  },

  async updateMany(updates, adminId) {
    const allowedKeys = ['listingExpiryDays', 'maxRenewals', 'reminderDays', 'matchMinScore'];
    for (const key of allowedKeys) {
      if (updates[key] !== undefined) {
        await Setting.findOneAndUpdate(
          { key },
          { key, value: updates[key], updatedBy: adminId },
          { upsert: true, new: true }
        );
      }
    }
    cache = null;
    return this.getAll();
  },

  invalidateCache() {
    cache = null;
  },
};
