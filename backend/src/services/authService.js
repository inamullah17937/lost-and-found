import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Listing from '../models/Listing.js';
import Claim from '../models/Claim.js';
import PasswordResetToken from '../models/PasswordResetToken.js';
import { env } from '../config/env.js';
import { TERMS_VERSION } from '../config/constants.js';
import {
  accountSuspended,
  badRequest,
  conflict,
  notFoundError,
  rateLimited,
  unauthorized,
} from '../utils/AppError.js';
import { publicUserCardSerializer, selfUserSerializer } from '../serializers/userSerializer.js';
import { ownerListingSerializer } from '../serializers/listingSerializer.js';
import { claimSerializer } from '../serializers/claimSerializer.js';
import { storageService } from './storageService.js';
import { emailService } from './emailService.js';
import { logger } from '../utils/logger.js';

// In-memory tracker for per-(IP, email) 5 failed login attempts in 15 minutes (FR-AUTH-12)
const loginAttemptMap = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 5;

const getFailKey = (ip, email) => `${ip || 'unknown'}:${String(email).toLowerCase()}`;

const checkLoginRateLimit = (ip, email) => {
  const key = getFailKey(ip, email);
  const rec = loginAttemptMap.get(key);
  if (!rec) return;
  if (Date.now() - rec.firstAt > WINDOW_MS) {
    loginAttemptMap.delete(key);
    return;
  }
  if (rec.count >= MAX_FAILS) {
    throw rateLimited('Too many failed login attempts. Please try again in 15 minutes.');
  }
};

const recordLoginFailure = (ip, email) => {
  const key = getFailKey(ip, email);
  const now = Date.now();
  const rec = loginAttemptMap.get(key);
  if (!rec || now - rec.firstAt > WINDOW_MS) {
    loginAttemptMap.set(key, { count: 1, firstAt: now });
  } else {
    rec.count += 1;
    loginAttemptMap.set(key, rec);
  }
};

const clearLoginFailure = (ip, email) => {
  loginAttemptMap.delete(getFailKey(ip, email));
};

export const resetLoginFailuresForTest = () => loginAttemptMap.clear();

export const authService = {
  async register({ displayName, email, password }) {
    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw conflict('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, env.bcryptCost);
    const user = await User.create({
      displayName: displayName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'member',
      status: 'active',
      emailVerified: !env.requireEmailVerification,
      termsAccepted: { version: TERMS_VERSION, acceptedAt: new Date() },
    });

    return { user, serialized: selfUserSerializer(user) };
  },

  async login({ email, password, ip }) {
    const normalizedEmail = email.toLowerCase().trim();
    checkLoginRateLimit(ip, normalizedEmail);

    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      recordLoginFailure(ip, normalizedEmail);
      throw unauthorized('Invalid email or password.');
    }

    if (user.status === 'deactivated') {
      throw unauthorized('Invalid email or password.');
    }

    const valid = await user.comparePassword(password);
    if (!valid) {
      recordLoginFailure(ip, normalizedEmail);
      user.loginFailures = {
        count: (user.loginFailures?.count || 0) + 1,
        lockedUntil: (user.loginFailures?.count || 0) + 1 >= MAX_FAILS ? new Date(Date.now() + WINDOW_MS) : null,
      };
      await user.save();
      throw unauthorized('Invalid email or password.');
    }

    if (user.status === 'suspended') {
      if (user.suspension?.until && new Date(user.suspension.until) <= new Date()) {
        // Suspension elapsed — lift automatically on login
        user.status = 'active';
        user.suspension = { reason: '', until: null, by: null, at: null };
      } else {
        throw accountSuspended(
          user.suspension?.reason
            ? `Account suspended: ${user.suspension.reason}. Contact support via our Contact page.`
            : 'Your account has been suspended. Please contact support.'
        );
      }
    }

    clearLoginFailure(ip, normalizedEmail);
    user.loginFailures = { count: 0, lockedUntil: null };
    user.lastLoginAt = new Date();
    await user.save();

    return { user, serialized: selfUserSerializer(user) };
  },

  async changePassword(userId, { currentPassword, newPassword }) {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) throw unauthorized();

    const valid = await user.comparePassword(currentPassword);
    if (!valid) {
      throw badRequest('Current password is incorrect.', [
        { field: 'currentPassword', message: 'Current password is incorrect.' },
      ]);
    }
    if (
      newPassword.toLowerCase() === user.email.toLowerCase() ||
      newPassword.toLowerCase() === user.displayName.toLowerCase()
    ) {
      throw badRequest('New password cannot be identical to your email or display name.');
    }

    user.passwordHash = await bcrypt.hash(newPassword, env.bcryptCost);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.mustChangePassword = false;
    await user.save();
    return user;
  },

  async forgotPassword({ email }) {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail, status: 'active' });
    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      await PasswordResetToken.create({
        user: user._id,
        tokenHash,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      });

      const resetUrl = `${env.clientOrigin}/reset-password/${rawToken}`;
      if (env.nodeEnv === 'development') {
        logger.info('dev_password_reset_link', { email: normalizedEmail, resetUrl });
      }
      await emailService.send({
        to: user.email,
        subject: 'Lost & Found: Password Reset',
        text: `Use this link within 30 minutes to reset your password: ${resetUrl}`,
      });
    }
    return {
      message: 'If an account exists for that email, a password reset link has been generated.',
    };
  },

  async resetPassword({ token, newPassword }) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const record = await PasswordResetToken.findOne({
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!record) {
      throw badRequest('Reset link is invalid or has expired.');
    }

    const user = await User.findById(record.user);
    if (!user || user.status !== 'active') {
      throw badRequest('Reset link is invalid.');
    }
    if (
      newPassword.toLowerCase() === user.email.toLowerCase() ||
      newPassword.toLowerCase() === user.displayName.toLowerCase()
    ) {
      throw badRequest('New password cannot be identical to your email or display name.');
    }

    user.passwordHash = await bcrypt.hash(newPassword, env.bcryptCost);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.mustChangePassword = false;
    await user.save();

    record.usedAt = new Date();
    await record.save();

    return { reset: true };
  },

  async deactivateAccount(userId, { password }) {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) throw unauthorized();
    const valid = await user.comparePassword(password);
    if (!valid) {
      throw unauthorized('Incorrect password.');
    }

    // Archive and close active listings, anonymize profile fields (FR-AUTH-18)
    await Listing.updateMany(
      { owner: user._id, status: { $in: ['active', 'pending_review', 'claim_pending'] } },
      { $set: { status: 'closed', closeReason: 'no_longer_needed', closedAt: new Date(), isArchived: true } }
    );

    user.status = 'deactivated';
    user.displayName = 'Deleted Member';
    user.profile = { bio: '', city: '', avatarUrl: '', avatarKey: '', phone: '' };
    user.email = `deleted_${user._id}@anonymised.local`;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.deactivatedAt = new Date();
    await user.save();

    return { deactivated: true };
  },

  async updateProfile(userId, updates) {
    const user = await User.findById(userId).select('+passwordHash +profile.phone');
    if (!user) throw notFoundError('User not found.');

    if (updates.email && updates.email !== user.email) {
      if (!updates.currentPassword) {
        throw badRequest('Current password is required to change your email.', [
          { field: 'currentPassword', message: 'Current password is required.' },
        ]);
      }
      const valid = await user.comparePassword(updates.currentPassword);
      if (!valid) {
        throw badRequest('Current password is incorrect.', [
          { field: 'currentPassword', message: 'Current password is incorrect.' },
        ]);
      }
      const existing = await User.findOne({ email: updates.email, _id: { $ne: userId } });
      if (existing) {
        throw conflict('Email is already in use.');
      }
      user.email = updates.email;
    }

    if (updates.displayName !== undefined) user.displayName = updates.displayName;
    if (updates.bio !== undefined) user.profile.bio = updates.bio;
    if (updates.city !== undefined) user.profile.city = updates.city;
    if (updates.phone !== undefined) user.profile.phone = updates.phone;
    if (updates.privacy) {
      if (updates.privacy.showDisplayName !== undefined) {
        user.privacy.showDisplayName = updates.privacy.showDisplayName;
      }
      if (updates.privacy.allowMessages !== undefined) {
        user.privacy.allowMessages = updates.privacy.allowMessages;
      }
      if (updates.privacy.notify) {
        user.privacy.notify = {
          ...user.privacy.notify.toObject?.(),
          ...updates.privacy.notify,
        };
      }
    }

    await user.save();
    return { user, serialized: selfUserSerializer(user) };
  },

  async updateAvatar(userId, file) {
    if (!file) throw badRequest('Please select an image file.');
    const user = await User.findById(userId);
    if (!user) throw notFoundError('User not found.');

    if (user.profile?.avatarKey) {
      await storageService.deleteImage(user.profile.avatarKey);
    }

    const saved = await storageService.saveImage(file.buffer, file.verifiedMime, `${user.displayName} avatar`, false);
    user.profile.avatarUrl = saved.thumbUrl;
    user.profile.avatarKey = saved.storageKey;
    await user.save();
    return { user, serialized: selfUserSerializer(user) };
  },

  async getPublicProfile(userId) {
    const user = await User.findOne({ _id: userId, status: 'active' }).lean();
    if (!user) throw notFoundError('Member not found.');
    const resolvedCount = await Listing.countDocuments({ owner: user._id, status: 'resolved' });
    return publicUserCardSerializer(user, resolvedCount);
  },

  async getSummary(userId) {
    const [openListings, pendingReview, claimPending, resolvedListings, pendingClaimsReceived, pendingClaimsSent] =
      await Promise.all([
        Listing.countDocuments({ owner: userId, status: 'active', isArchived: false }),
        Listing.countDocuments({ owner: userId, status: 'pending_review' }),
        Listing.countDocuments({ owner: userId, status: 'claim_pending' }),
        Listing.countDocuments({ owner: userId, status: 'resolved' }),
        Claim.countDocuments({ finder: userId, status: { $in: ['submitted', 'under_review', 'info_requested'] } }),
        Claim.countDocuments({ claimant: userId, status: { $in: ['submitted', 'under_review', 'info_requested'] } }),
      ]);

    return {
      openListings,
      pendingReview,
      claimPending,
      resolvedListings,
      pendingClaims: pendingClaimsReceived + pendingClaimsSent,
      pendingClaimsReceived,
      pendingClaimsSent,
    };
  },

  async exportData(userId) {
    const [user, listings, claims] = await Promise.all([
      User.findById(userId).select('+profile.phone').lean(),
      Listing.find({ owner: userId }).select('+privateClues +exactLocationNote').populate('category', 'name slug').lean(),
      Claim.find({ claimant: userId }).populate('listing', 'title slug type').lean(),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      profile: selfUserSerializer(user),
      listings: listings.map((l) => ownerListingSerializer(l)),
      claimsAuthored: claims.map((c) => claimSerializer(c, { viewerId: userId })),
    };
  },
};
