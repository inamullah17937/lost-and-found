import Report from '../models/Report.js';
import Listing from '../models/Listing.js';
import Message from '../models/Message.js';
import Claim from '../models/Claim.js';
import User from '../models/User.js';
import { conflict, forbidden, notFoundError } from '../utils/AppError.js';
import { notificationService } from './notificationService.js';

export const reportService = {
  async create(user, { targetType, targetId, reason, description }) {
    // Check duplicate open report by same user on same target (FR-RPT-02, TC-RPT-01)
    const existing = await Report.findOne({
      reporter: user._id,
      targetType,
      target: targetId,
      status: 'open',
    });
    if (existing) {
      throw conflict('You already have an open report for this item.');
    }

    let snapshot = {};
    if (targetType === 'listing') {
      const listing = await Listing.findById(targetId).lean();
      if (!listing) throw notFoundError('Listing not found.');
      if (String(listing.owner) === String(user._id)) {
        throw forbidden('You cannot report your own listing.');
      }
      snapshot = {
        title: listing.title,
        description: listing.description,
        ownerId: String(listing.owner),
        status: listing.status,
      };
    } else if (targetType === 'user') {
      const targetUser = await User.findById(targetId).lean();
      if (!targetUser) throw notFoundError('User not found.');
      if (String(targetUser._id) === String(user._id)) {
        throw forbidden('You cannot report yourself.');
      }
      snapshot = {
        displayName: targetUser.displayName,
        bio: targetUser.profile?.bio || '',
        status: targetUser.status,
      };
    } else if (targetType === 'message') {
      const msg = await Message.findById(targetId).populate('conversation', 'participants').lean();
      if (!msg) throw notFoundError('Message not found.');
      const isParticipant = msg.conversation?.participants?.some(
        (p) => String(p) === String(user._id)
      );
      if (!isParticipant) throw notFoundError('Message not found.');
      await Message.updateOne({ _id: msg._id }, { $set: { flagged: true } });
      snapshot = {
        body: msg.body,
        senderId: String(msg.sender),
        conversationId: String(msg.conversation._id),
        sentAt: msg.createdAt,
      };
    } else if (targetType === 'claim') {
      const claim = await Claim.findById(targetId).lean();
      if (!claim) throw notFoundError('Claim not found.');
      if (String(claim.claimant) !== String(user._id) && String(claim.finder) !== String(user._id)) {
        throw notFoundError('Claim not found.');
      }
      snapshot = {
        statement: claim.statement,
        status: claim.status,
        listingId: String(claim.listing),
      };
    }

    const report = await Report.create({
      reporter: user._id,
      targetType,
      target: targetId,
      reason,
      description,
      snapshot,
      status: 'open',
    });

    await notificationService.notifyStaff({
      type: 'account_notice',
      title: 'New user report submitted',
      body: `A ${targetType} was reported for ${reason.replace(/_/g, ' ')}.`,
      link: '/admin/reports',
      refs: { reportId: report._id },
    });

    return {
      id: String(report._id),
      targetType: report.targetType,
      reason: report.reason,
      status: report.status,
      createdAt: report.createdAt,
    };
  },
};
