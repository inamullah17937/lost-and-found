import fs from 'fs';
import os from 'os';
import cron from 'node-cron';
import JobLock from '../models/JobLock.js';
import Listing from '../models/Listing.js';
import Claim from '../models/Claim.js';
import User from '../models/User.js';
import PasswordResetToken from '../models/PasswordResetToken.js';
import { env } from '../config/env.js';
import { settingsService } from '../services/settingsService.js';
import { notificationService } from '../services/notificationService.js';
import { matchService } from '../services/matchService.js';
import { logger } from '../utils/logger.js';

const instanceId = `${os.hostname()}-${process.pid}`;

const acquireLock = async (jobName, ttlMs = 5 * 60 * 1000) => {
  const now = new Date();
  const lockedUntil = new Date(now.getTime() + ttlMs);
  const lock = await JobLock.findOneAndUpdate(
    {
      jobName,
      $or: [{ lockedUntil: { $lt: now } }, { lockedBy: instanceId }],
    },
    { $set: { jobName, lockedUntil, lockedBy: instanceId } },
    { upsert: true, new: true }
  ).catch(() => null);
  return Boolean(lock && lock.lockedBy === instanceId);
};

export const jobRunners = {
  /**
   * Expire past-due active listings, mark matches stale, notify owners (FR-LST-12, TC-LST-04).
   */
  async expireListings() {
    const now = new Date();
    const expiredDocs = await Listing.find({ status: 'active', expiresAt: { $lt: now } }).select('_id owner title slug');
    for (const l of expiredDocs) {
      l.status = 'expired';
      await l.save();
      await matchService.markStaleForListing(l._id);
      await notificationService.create({
        recipient: l.owner,
        type: 'listing_status',
        title: 'Your listing has expired',
        body: `"${l.title}" has expired. You can renew it from My Listings if you still need it.`,
        link: `/my-listings/${l._id}`,
        refs: { listingId: l._id },
      });
    }
    return expiredDocs.length;
  },

  /**
   * Notify owners 7 days before listing expiry (FR-LST-12).
   */
  async expiryReminders() {
    const reminderDays = (await settingsService.get('reminderDays')) || 7;
    const cutoff = new Date(Date.now() + reminderDays * 86400000);
    const soonDocs = await Listing.find({
      status: 'active',
      expiryReminderSent: false,
      expiresAt: { $lte: cutoff, $gt: new Date() },
    }).select('_id owner title');

    for (const l of soonDocs) {
      l.expiryReminderSent = true;
      await l.save();
      await notificationService.create({
        recipient: l.owner,
        type: 'listing_status',
        title: 'Your listing is expiring soon',
        body: `"${l.title}" expires in ${reminderDays} days. Renew it if you still need it.`,
        link: `/my-listings/${l._id}`,
        refs: { listingId: l._id },
      });
    }
    return soonDocs.length;
  },

  /**
   * Auto-withdraw stale claims and remind finders at 7 and 21 days (FR-CLM-20).
   */
  async claimTimeouts() {
    const now = Date.now();
    const d14 = new Date(now - 14 * 86400000);
    const d30 = new Date(now - 30 * 86400000);
    const d21 = new Date(now - 21 * 86400000);
    const d7 = new Date(now - 7 * 86400000);

    const staleInfo = await Claim.find({ status: 'info_requested', updatedAt: { $lt: d14 } }).populate('listing', 'title');
    const staleSubmitted = await Claim.find({ status: 'submitted', createdAt: { $lt: d30 } }).populate('listing', 'title');

    for (const c of [...staleInfo, ...staleSubmitted]) {
      const prev = c.status;
      c.status = 'withdrawn';
      c.history.push({
        actor: null,
        action: 'auto_withdrawn',
        from: prev,
        to: 'withdrawn',
        note: 'Automatically withdrawn due to inactivity timeout.',
      });
      await c.save();
      await notificationService.create({
        recipient: c.claimant,
        type: 'claim_rejected',
        title: 'Claim timed out',
        body: `Your claim on "${c.listing?.title}" was automatically withdrawn after inactivity.`,
        link: `/claims/${c._id}`,
        refs: { claimId: c._id },
      });
    }

    // Finder reminders at 7 and 21 days
    const remind7 = await Claim.find({ status: 'submitted', reminded7d: false, createdAt: { $lt: d7, $gte: d21 } }).populate('listing', 'title');
    for (const c of remind7) {
      c.reminded7d = true;
      await c.save();
      await notificationService.create({
        recipient: c.finder,
        type: 'claim_received',
        title: 'Pending claim reminder',
        body: `A claim on "${c.listing?.title}" has been awaiting your review for 7 days.`,
        link: `/claims/${c._id}`,
        refs: { claimId: c._id },
      });
    }

    const remind21 = await Claim.find({ status: 'submitted', reminded21d: false, createdAt: { $lt: d21, $gte: d30 } }).populate('listing', 'title');
    for (const c of remind21) {
      c.reminded21d = true;
      await c.save();
      await notificationService.create({
        recipient: c.finder,
        type: 'claim_received',
        title: 'Urgent claim review reminder',
        body: `A claim on "${c.listing?.title}" will auto-expire in 9 days if unreviewed.`,
        link: `/claims/${c._id}`,
        refs: { claimId: c._id },
      });
    }
    return staleInfo.length + staleSubmitted.length;
  },

  /**
   * Remind counterpart when one party confirmed handover >7 days ago (FR-CLM-13).
   */
  async handoverReminders() {
    const d7 = new Date(Date.now() - 7 * 86400000);
    const claims = await Claim.find({
      status: 'accepted',
      'handover.reminderSentAt': null,
      $or: [
        { 'handover.finderConfirmedAt': { $lt: d7 }, 'handover.claimantConfirmedAt': null },
        { 'handover.claimantConfirmedAt': { $lt: d7 }, 'handover.finderConfirmedAt': null },
      ],
    }).populate('listing', 'title');

    for (const c of claims) {
      const recipient = c.handover.finderConfirmedAt ? c.claimant : c.finder;
      c.handover.reminderSentAt = new Date();
      await c.save();
      await notificationService.create({
        recipient,
        type: 'handover_reminder',
        title: 'Handover confirmation reminder',
        body: `Please confirm whether you received/handed over "${c.listing?.title}".`,
        link: `/claims/${c._id}`,
        refs: { claimId: c._id },
      });
    }
    return claims.length;
  },

  /**
   * Automatically reactivate users whose suspension end date passed (Section 8.3.4).
   */
  async suspensionLifts() {
    const users = await User.find({
      status: 'suspended',
      'suspension.until': { $ne: null, $lte: new Date() },
    });
    for (const u of users) {
      u.status = 'active';
      u.suspension = { reason: '', until: null, by: null, at: null };
      await u.save();
      await Listing.updateMany(
        { owner: u._id, status: 'hidden', 'moderation.hiddenBySuspension': true },
        { $set: { status: 'active', 'moderation.hiddenBySuspension': false, 'moderation.hiddenReason': '' } }
      );
      await notificationService.create({
        recipient: u._id,
        type: 'account_notice',
        title: 'Account suspension lifted',
        body: 'Your temporary suspension has ended and your account is active again.',
        link: '/dashboard',
      });
    }
    return users.length;
  },

  /**
   * Delete orphaned upload files and expired password reset tokens (FR-UPL-07, Section 8.4).
   */
  async cleanupOrphans() {
    await PasswordResetToken.deleteMany({ expiresAt: { $lt: new Date(Date.now() - 1800000) } });
    if (!fs.existsSync(env.uploadDir)) return 0;

    const [listings, claims, users] = await Promise.all([
      Listing.find({}).setOptions({ includeDeleted: true }).select('photos').lean(),
      Claim.find({}).select('evidencePhotos').lean(),
      User.find({}).select('profile.avatarKey').lean(),
    ]);

    const referenced = new Set();
    for (const l of listings) {
      for (const p of l.photos || []) {
        if (p.storageKey) {
          referenced.add(p.storageKey);
          referenced.add(p.storageKey.replace(/(\.[^.]+)$/, '_thumb$1'));
        }
      }
    }
    for (const c of claims) {
      for (const p of c.evidencePhotos || []) {
        if (p.storageKey) {
          referenced.add(p.storageKey);
          referenced.add(p.storageKey.replace(/(\.[^.]+)$/, '_thumb$1'));
        }
      }
    }
    for (const u of users) {
      if (u.profile?.avatarKey) {
        referenced.add(u.profile.avatarKey);
        referenced.add(u.profile.avatarKey.replace(/(\.[^.]+)$/, '_thumb$1'));
      }
    }

    const files = await fs.promises.readdir(env.uploadDir);
    let removed = 0;
    const oneHourAgo = Date.now() - 3600000;
    for (const file of files) {
      if (file === '.gitkeep' || referenced.has(file)) continue;
      const full = `${env.uploadDir}/${file}`;
      const stat = await fs.promises.stat(full).catch(() => null);
      if (stat && stat.mtimeMs < oneHourAgo) {
        await fs.promises.unlink(full).catch(() => {});
        removed += 1;
      }
    }
    return removed;
  },
};

const runLocked = (name, fn) => async () => {
  try {
    if (await acquireLock(name)) {
      await fn();
    }
  } catch (err) {
    logger.warn('scheduled_job_error', { job: name, message: err.message });
  }
};

export const startScheduler = () => {
  if (env.isTest) return [];
  const tasks = [
    cron.schedule('0 2 * * *', runLocked('expireListings', jobRunners.expireListings)),
    cron.schedule('0 9 * * *', runLocked('expiryReminders', jobRunners.expiryReminders)),
    cron.schedule('0 3 * * *', runLocked('claimTimeouts', jobRunners.claimTimeouts)),
    cron.schedule('0 10 * * *', runLocked('handoverReminders', jobRunners.handoverReminders)),
    cron.schedule('*/15 * * * *', runLocked('suspensionLifts', jobRunners.suspensionLifts)),
    cron.schedule('0 4 * * 0', runLocked('cleanupOrphans', jobRunners.cleanupOrphans)),
  ];
  return tasks;
};
