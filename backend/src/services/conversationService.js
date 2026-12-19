import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Listing from '../models/Listing.js';
import User from '../models/User.js';
import {
  badRequest,
  conflict,
  forbidden,
  notFoundError,
} from '../utils/AppError.js';
import { detectContactInfo } from '../utils/sanitize.js';
import { serializeOwnerSummary } from '../serializers/listingSerializer.js';
import { notificationService } from './notificationService.js';

const serializeConversation = (conv, viewerId) => {
  const doc = conv.toObject ? conv.toObject() : conv;
  const participants = doc.participants || [];
  const other = participants.find((p) => String(p._id || p) !== String(viewerId));
  const unreadMap = doc.unread instanceof Map ? Object.fromEntries(doc.unread) : doc.unread || {};

  return {
    id: String(doc._id),
    context: doc.context,
    listing: doc.listing
      ? {
          id: String(doc.listing._id || doc.listing),
          slug: doc.listing.slug,
          title: doc.listing.title,
          type: doc.listing.type,
          status: doc.listing.status,
          thumbUrl: doc.listing.photos?.[0]?.thumbUrl || null,
        }
      : null,
    claimId: doc.claim ? String(doc.claim) : null,
    counterpart:
      other && typeof other === 'object'
        ? {
            ...serializeOwnerSummary(other),
            status: other.status,
          }
        : null,
    lastMessageAt: doc.lastMessageAt,
    lastMessagePreview: doc.lastMessagePreview || '',
    unreadCount: unreadMap[String(viewerId)] || 0,
    blockedBy: (doc.blockedBy || []).map(String),
    isBlockedByMe: (doc.blockedBy || []).some((id) => String(id) === String(viewerId)),
    isBlocked: (doc.blockedBy || []).length > 0,
    isReadOnly: Boolean(doc.isReadOnly),
    createdAt: doc.createdAt,
  };
};

const checkReadOnlyLifecycle = async (conv) => {
  if (conv.isReadOnly) return true;
  if (!conv.listing) return false;
  const listing = await Listing.findById(conv.listing).select('status resolvedAt closedAt').lean();
  if (!listing) return false;
  if (['resolved', 'closed'].includes(listing.status)) {
    const endDate = listing.resolvedAt || listing.closedAt;
    if (endDate && Date.now() - new Date(endDate).getTime() > 14 * 86400000) {
      await Conversation.updateOne({ _id: conv._id }, { $set: { isReadOnly: true, readOnlyAt: new Date() } });
      conv.isReadOnly = true;
      return true;
    }
  }
  return false;
};

export const conversationService = {
  async startInquiry(listingId, user, { body, confirmContactShare }) {
    const listing = await Listing.findById(listingId).populate('owner', 'displayName privacy status');
    if (!listing) throw notFoundError('Listing not found.');

    if (String(listing.owner._id) === String(user._id)) {
      throw forbidden('You cannot message yourself about your own listing.');
    }
    if (!['active', 'claim_pending'].includes(listing.status)) {
      throw conflict('This listing is no longer accepting new inquiries.');
    }
    if (listing.owner.privacy?.allowMessages === false) {
      throw forbidden('This member has disabled direct inquiries. Please submit a claim instead.');
    }

    if (detectContactInfo(body) && !confirmContactShare) {
      throw badRequest('Sharing contact details is not recommended.', [
        {
          field: 'body',
          message: 'Sharing contact details is not recommended. Confirm if you still wish to send.',
          code: 'CONTACT_WARNING',
        },
      ]);
    }

    const participantsSorted = [String(user._id), String(listing.owner._id)].sort();

    let conv = await Conversation.findOne({
      context: 'listing',
      listing: listing._id,
      participants: { $all: participantsSorted, $size: 2 },
    });

    let isNew = false;
    if (!conv) {
      conv = await Conversation.create({
        context: 'listing',
        listing: listing._id,
        participants: participantsSorted,
        lastMessageAt: new Date(),
        lastMessagePreview: body.slice(0, 120),
        unread: { [String(listing.owner._id)]: 1, [String(user._id)]: 0 },
      });
      isNew = true;
    }

    if ((conv.blockedBy || []).length > 0) {
      throw forbidden('This conversation is blocked.');
    }

    const msg = await Message.create({
      conversation: conv._id,
      sender: user._id,
      body,
    });

    if (!isNew) {
      const ownerKey = String(listing.owner._id);
      const currentUnread = conv.unread.get(ownerKey) || 0;
      conv.unread.set(ownerKey, currentUnread + 1);
      conv.lastMessageAt = new Date();
      conv.lastMessagePreview = body.slice(0, 120);
      await conv.save();
    }

    await notificationService.create({
      recipient: listing.owner._id,
      type: isNew ? 'inquiry_received' : 'message_received',
      title: isNew ? 'New inquiry on your listing' : 'New message received',
      body: `You have a new message regarding "${listing.title}".`,
      link: `/messages/${conv._id}`,
      refs: { listingId: listing._id, conversationId: conv._id },
    });

    const populated = await Conversation.findById(conv._id)
      .populate('listing', 'slug title type status photos')
      .populate('participants', 'displayName profile.avatarUrl privacy.showDisplayName status createdAt');

    return {
      conversation: serializeConversation(populated, user._id),
      message: {
        id: String(msg._id),
        senderId: String(msg.sender),
        body: msg.body,
        readAt: msg.readAt,
        createdAt: msg.createdAt,
      },
    };
  },

  async list(userId) {
    const convs = await Conversation.find({ participants: userId })
      .sort({ lastMessageAt: -1 })
      .populate('listing', 'slug title type status photos')
      .populate('participants', 'displayName profile.avatarUrl privacy.showDisplayName status createdAt');

    return convs.map((c) => serializeConversation(c, userId));
  },

  async getMessages(convId, userId, { before, limit = 30 }) {
    const conv = await Conversation.findById(convId)
      .populate('listing', 'slug title type status photos')
      .populate('participants', 'displayName profile.avatarUrl privacy.showDisplayName status createdAt');

    if (!conv || !conv.participants.some((p) => String(p._id) === String(userId))) {
      // TC-MSG-01: non-participant receives 404
      throw notFoundError('Conversation not found.');
    }

    await checkReadOnlyLifecycle(conv);

    const filter = { conversation: conv._id };
    if (before && !Number.isNaN(Date.parse(before))) {
      filter.createdAt = { $lt: new Date(before) };
    }

    const msgs = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(50, Math.max(1, parseInt(limit, 10) || 30)))
      .lean();

    // Mark incoming messages read on open (FR-MSG-07)
    const now = new Date();
    await Message.updateMany(
      { conversation: conv._id, sender: { $ne: userId }, readAt: null },
      { $set: { readAt: now } }
    );
    conv.unread.set(String(userId), 0);
    await conv.save();

    return {
      conversation: serializeConversation(conv, userId),
      messages: msgs.reverse().map((m) => ({
        id: String(m._id),
        senderId: String(m.sender),
        body: m.body,
        readAt: m.readAt || (String(m.sender) !== String(userId) ? now : null),
        flagged: Boolean(m.flagged),
        createdAt: m.createdAt,
      })),
    };
  },

  async sendMessage(convId, user, { body, confirmContactShare }) {
    const conv = await Conversation.findById(convId).populate('listing', 'title status');
    if (!conv || !conv.participants.some((p) => String(p) === String(user._id))) {
      throw notFoundError('Conversation not found.');
    }

    if (await checkReadOnlyLifecycle(conv)) {
      throw conflict('This conversation is read-only because the listing was closed over 14 days ago.');
    }

    if ((conv.blockedBy || []).length > 0) {
      throw forbidden('Messages cannot be sent in a blocked conversation.');
    }

    const otherId = conv.participants.find((p) => String(p) !== String(user._id));
    const otherUser = await User.findById(otherId).select('status').lean();
    if (!otherUser || otherUser.status !== 'active') {
      throw conflict('The other participant is currently unavailable.');
    }

    if (detectContactInfo(body) && !confirmContactShare) {
      throw badRequest('Sharing contact details is not recommended.', [
        {
          field: 'body',
          message: 'Sharing contact details is not recommended. Confirm if you still wish to send.',
          code: 'CONTACT_WARNING',
        },
      ]);
    }

    const msg = await Message.create({
      conversation: conv._id,
      sender: user._id,
      body,
    });

    const otherKey = String(otherId);
    const prevUnread = conv.unread.get(otherKey) || 0;
    conv.unread.set(otherKey, prevUnread + 1);
    conv.lastMessageAt = new Date();
    conv.lastMessagePreview = body.slice(0, 120);
    await conv.save();

    await notificationService.create({
      recipient: otherId,
      type: 'message_received',
      title: 'New message received',
      body: `You have a new message about "${conv.listing?.title || 'a listing'}".`,
      link: `/messages/${conv._id}`,
      refs: { conversationId: conv._id, listingId: conv.listing?._id },
    });

    return {
      id: String(msg._id),
      senderId: String(msg.sender),
      body: msg.body,
      readAt: msg.readAt,
      createdAt: msg.createdAt,
    };
  },

  async markRead(convId, userId) {
    const conv = await Conversation.findById(convId);
    if (!conv || !conv.participants.some((p) => String(p) === String(userId))) {
      throw notFoundError('Conversation not found.');
    }
    await Message.updateMany(
      { conversation: conv._id, sender: { $ne: userId }, readAt: null },
      { $set: { readAt: new Date() } }
    );
    conv.unread.set(String(userId), 0);
    await conv.save();
    return { read: true };
  },

  async toggleBlock(convId, userId) {
    const conv = await Conversation.findById(convId);
    if (!conv || !conv.participants.some((p) => String(p) === String(userId))) {
      throw notFoundError('Conversation not found.');
    }
    const already = conv.blockedBy.some((id) => String(id) === String(userId));
    if (already) {
      conv.blockedBy = conv.blockedBy.filter((id) => String(id) !== String(userId));
    } else {
      conv.blockedBy.push(userId);
    }
    await conv.save();
    return { blocked: !already };
  },

  async getUnreadCount(userId) {
    const convs = await Conversation.find({ participants: userId }).select('unread').lean();
    let total = 0;
    for (const c of convs) {
      total += c.unread?.[String(userId)] || 0;
    }
    return total;
  },
};
