import path from 'path';
import Category from '../models/Category.js';
import ContactMessage from '../models/ContactMessage.js';
import Claim from '../models/Claim.js';
import { getDbHealth } from '../config/db.js';
import { storageService } from './storageService.js';
import { notFoundError } from '../utils/AppError.js';

export const utilityService = {
  async listActiveCategories() {
    const cats = await Category.find({ isActive: true }).sort({ order: 1, name: 1 }).lean();
    return cats.map((c) => ({ id: String(c._id), name: c.name, slug: c.slug, icon: c.icon, order: c.order }));
  },

  async submitContact(data) {
    const doc = await ContactMessage.create(data);
    return { id: String(doc._id), submitted: true };
  },

  getHealth() {
    const db = getDbHealth();
    return {
      status: db === 'up' ? 'ok' : 'degraded',
      db,
      uptime: Math.round(process.uptime()),
    };
  },

  async resolveControlledFile(key, user) {
    const safeKey = path.basename(String(key || ''));
    if (!safeKey || !/^(pub|ev)_[a-zA-Z0-9_-]+(_thumb)?\.(jpg|jpeg|png|webp)$/.test(safeKey)) {
      throw notFoundError('File not found.');
    }

    // Evidence photos (ev_*) are restricted to claim participants and staff only (API-76)
    if (safeKey.startsWith('ev_')) {
      if (!user) throw notFoundError('File not found.');
      const isStaff = user.role === 'moderator' || user.role === 'admin';
      if (!isStaff) {
        const baseKey = safeKey.replace('_thumb', '');
        const claim = await Claim.findOne({
          'evidencePhotos.storageKey': baseKey,
          $or: [{ claimant: user._id }, { finder: user._id }],
        }).lean();
        if (!claim) throw notFoundError('File not found.');
      }
    }

    const stream = storageService.getStream(safeKey);
    if (!stream) throw notFoundError('File not found.');
    const mime = storageService.getMimeFromKey(safeKey);
    return { stream, mime };
  },
};
