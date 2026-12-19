import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { emailService } from './emailService.js';
import { logger } from '../utils/logger.js';

const TYPE_TO_PREF_KEY = {
  claim_received: 'claims',
  claim_info_requested: 'claims',
  claim_updated: 'claims',
  claim_accepted: 'claims',
  claim_rejected: 'claims',
  claim_resolved: 'claims',
  handover_reminder: 'claims',
  inquiry_received: 'messages',
  message_received: 'messages',
  possible_match: 'matches',
  listing_status: 'listings',
};

const MANDATORY_TYPES = new Set(['account_notice', 'claim_disputed', 'report_outcome']);

/**
 * Notification service (FR-NOT-01..07, NFR-REL-05).
 * Bodies NEVER include private clues, claimant answers, or contact details.
 */
export const notificationService = {
  async create({ recipient, type, title, body, link = '/dashboard', refs = {}, session = null }) {
    try {
      const user = await User.findById(recipient).select('email privacy role status').lean();
      if (!user || user.status === 'deactivated') return null;

      // Respect per-type notification preferences except mandatory security/moderation notices (FR-NOT-05)
      if (!MANDATORY_TYPES.has(type)) {
        const prefKey = TYPE_TO_PREF_KEY[type];
        if (prefKey && user.privacy?.notify?.[prefKey] === false) {
          return null;
        }
      }

      const payload = {
        recipient: user._id,
        type,
        title: String(title).slice(0, 200),
        body: String(body || '').slice(0, 500),
        link,
        refs,
      };

      const doc = session
        ? (await Notification.create([payload], { session }))[0]
        : await Notification.create(payload);

      if (user.privacy?.notify?.emailAlerts && user.email) {
        emailService.send({ to: user.email, subject: `Lost & Found: ${title}`, text: body }).catch(() => {});
      }
      return doc;
    } catch (err) {
      logger.warn('notification_create_failed', { type, message: err.message });
      return null;
    }
  },

  async notifyStaff({ type, title, body, link, refs = {} }) {
    try {
      const staff = await User.find({
        role: { $in: ['moderator', 'admin'] },
        status: 'active',
      })
        .select('_id')
        .lean();
      await Promise.all(
        staff.map((s) => this.create({ recipient: s._id, type, title, body, link, refs }))
      );
    } catch (err) {
      logger.warn('notify_staff_failed', { message: err.message });
    }
  },

  async listForUser(userId, { unreadOnly = false, page = 1, limit = 20 }) {
    const filter = { recipient: userId };
    if (unreadOnly) filter.readAt = null;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Notification.countDocuments(filter),
    ]);
    return {
      items: items.map((n) => ({
        id: String(n._id),
        type: n.type,
        title: n.title,
        body: n.body,
        link: n.link,
        refs: n.refs || {},
        readAt: n.readAt,
        isRead: Boolean(n.readAt),
        createdAt: n.createdAt,
      })),
      total,
    };
  },

  async getUnreadCount(userId) {
    return Notification.countDocuments({ recipient: userId, readAt: null });
  },

  async markOneRead(notificationId, userId) {
    const doc = await Notification.findOneAndUpdate(
      { _id: notificationId, recipient: userId },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    return doc;
  },

  async markAllRead(userId) {
    await Notification.updateMany({ recipient: userId, readAt: null }, { $set: { readAt: new Date() } });
    return true;
  },
};
