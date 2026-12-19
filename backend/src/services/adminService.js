import User from '../models/User.js';
import Listing from '../models/Listing.js';
import Claim from '../models/Claim.js';
import Report from '../models/Report.js';
import Category from '../models/Category.js';
import AuditLog from '../models/AuditLog.js';
import ContactMessage from '../models/ContactMessage.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { badRequest, conflict, forbidden, notFoundError } from '../utils/AppError.js';
import { buildMeta } from '../utils/response.js';
import { ownerListingSerializer } from '../serializers/listingSerializer.js';
import { claimSerializer } from '../serializers/claimSerializer.js';
import { adminUserSerializer } from '../serializers/userSerializer.js';
import { escapeRegex } from '../utils/sanitize.js';
import { recordAudit } from './auditService.js';
import { notificationService } from './notificationService.js';
import { settingsService } from './settingsService.js';
import { matchService } from './matchService.js';

let statsCache = null;
let statsCacheAt = 0;

export const adminService = {
  async getStats() {
    if (statsCache && Date.now() - statsCacheAt < 60 * 1000) {
      return statsCache;
    }

    const now = Date.now();
    const d7 = new Date(now - 7 * 86400000);
    const d30 = new Date(now - 30 * 86400000);

    const [
      openLost,
      openFound,
      pendingReview,
      pendingClaims,
      disputedClaims,
      openReports,
      resolved7d,
      resolved30d,
      newMembers7d,
      suspendedUsers,
    ] = await Promise.all([
      Listing.countDocuments({ type: 'lost', status: { $in: ['active', 'claim_pending'] } }),
      Listing.countDocuments({ type: 'found', status: { $in: ['active', 'claim_pending'] } }),
      Listing.countDocuments({ status: 'pending_review' }),
      Claim.countDocuments({ status: { $in: ['submitted', 'info_requested', 'under_review'] } }),
      Claim.countDocuments({ status: 'disputed' }),
      Report.countDocuments({ status: { $in: ['open', 'in_review'] } }),
      Listing.countDocuments({ status: 'resolved', resolvedAt: { $gte: d7 } }),
      Listing.countDocuments({ status: 'resolved', resolvedAt: { $gte: d30 } }),
      User.countDocuments({ createdAt: { $gte: d7 }, role: 'member' }),
      User.countDocuments({ status: 'suspended' }),
    ]);

    statsCache = {
      openLost,
      openFound,
      pendingReview,
      pendingClaims,
      disputedClaims,
      openReports,
      resolved7d,
      resolved30d,
      newMembers7d,
      suspendedUsers,
    };
    statsCacheAt = Date.now();
    return statsCache;
  },

  async getTrends(days = 30) {
    const safeDays = Math.min(90, Math.max(7, parseInt(days, 10) || 30));
    const since = new Date(Date.now() - safeDays * 86400000);

    const [createdAgg, resolvedAgg, topCategoriesAgg] = await Promise.all([
      Listing.aggregate([
        { $match: { createdAt: { $gte: since }, deletedAt: null } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Listing.aggregate([
        { $match: { resolvedAt: { $gte: since }, status: 'resolved', deletedAt: null } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Listing.aggregate([
        { $match: { deletedAt: null } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'cat',
          },
        },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        { $project: { name: { $ifNull: ['$cat.name', 'Unknown'] }, count: 1 } },
      ]),
    ]);

    const createdMap = new Map(createdAgg.map((r) => [r._id, r.count]));
    const resolvedMap = new Map(resolvedAgg.map((r) => [r._id, r.count]));
    const dailySeries = [];
    for (let i = safeDays - 1; i >= 0; i--) {
      const dateStr = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      dailySeries.push({
        date: dateStr,
        newListings: createdMap.get(dateStr) || 0,
        resolvedListings: resolvedMap.get(dateStr) || 0,
      });
    }

    return {
      dailySeries,
      topCategories: topCategoriesAgg.map((c) => ({ name: c.name, count: c.count })),
    };
  },

  async listListings(query) {
    const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20', 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.type) filter.type = query.type;
    if (query.status) filter.status = query.status;
    if (query.category) filter.category = query.category;
    if (query.flagged === 'true') filter['moderation.flagged'] = true;
    if (query.owner) filter.owner = query.owner;
    if (query.q) filter.$text = { $search: String(query.q).slice(0, 100) };

    const [docs, total] = await Promise.all([
      Listing.find(filter)
        .setOptions({ includeDeleted: query.includeDeleted === 'true' })
        .select('+privateClues +exactLocationNote')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('category', 'name slug icon')
        .populate('owner', 'displayName email role status createdAt')
        .lean(),
      Listing.countDocuments(filter).setOptions({ includeDeleted: query.includeDeleted === 'true' }),
    ]);

    return {
      items: docs.map((d) => ({
        ...ownerListingSerializer(d, { includeModeration: true }),
        ownerEmail: d.owner?.email || '',
      })),
      meta: buildMeta(page, limit, total),
    };
  },

  async moderateListingStatus(listingId, staff, action, reason = '', req = null) {
    const listing = await Listing.findById(listingId).setOptions({ includeDeleted: true });
    if (!listing) throw notFoundError('Listing not found.');

    // BR-07: Staff cannot moderate their own content
    if (String(listing.owner) === String(staff._id)) {
      throw forbidden('Staff members cannot moderate their own listings.');
    }

    if (action === 'hide') {
      if (!reason?.trim()) throw badRequest('A reason is required to hide a listing.');
      listing.moderation = {
        ...listing.moderation,
        previousStatus: listing.status === 'hidden' ? listing.moderation?.previousStatus || 'active' : listing.status,
        hiddenReason: reason.trim(),
        hiddenBy: staff._id,
        hiddenAt: new Date(),
        hiddenBySuspension: false,
      };
      listing.status = 'hidden';
      await matchService.markStaleForListing(listing._id);
      await notificationService.create({
        recipient: listing.owner,
        type: 'listing_status',
        title: 'Listing hidden by moderator',
        body: `Your listing "${listing.title}" was hidden. Reason: ${reason.trim()}.`,
        link: `/my-listings/${listing._id}`,
        refs: { listingId: listing._id },
      });
    } else if (action === 'unhide') {
      const target = listing.moderation?.previousStatus && listing.moderation.previousStatus !== 'hidden'
        ? listing.moderation.previousStatus
        : 'active';
      listing.status = target;
      listing.moderation.hiddenReason = '';
      listing.moderation.hiddenBySuspension = false;
      await notificationService.create({
        recipient: listing.owner,
        type: 'listing_status',
        title: 'Listing restored',
        body: `Your listing "${listing.title}" is visible again.`,
        link: `/listings/${listing.slug}`,
        refs: { listingId: listing._id },
      });
    } else if (action === 'restore') {
      listing.deletedAt = null;
      if (listing.status === 'pending_review') listing.status = 'active';
    } else if (action === 'approve') {
      listing.status = 'active';
      listing.moderation.flagged = false;
      matchService.evaluateForListing(listing._id).catch(() => {});
    }

    await listing.save();
    await recordAudit({
      actor: staff,
      actorRole: staff.role,
      action: `listing_${action}`,
      targetType: 'listing',
      targetId: listing._id,
      summary: `Staff executed ${action} on listing "${listing.title}"`,
      reason,
      req,
    });
    statsCache = null;
    return ownerListingSerializer(listing, { includeModeration: true });
  },

  async editListingByStaff(listingId, staff, updates, req = null) {
    const listing = await Listing.findById(listingId);
    if (!listing) throw notFoundError('Listing not found.');
    if (String(listing.owner) === String(staff._id)) {
      throw forbidden('Staff members cannot moderate their own listings.');
    }
    if (updates.title) listing.title = updates.title;
    if (updates.description) listing.description = updates.description;
    if (updates.distinguishingFeatures !== undefined) {
      listing.distinguishingFeatures = updates.distinguishingFeatures;
    }
    await listing.save();
    await recordAudit({
      actor: staff,
      actorRole: staff.role,
      action: 'listing_staff_edit',
      targetType: 'listing',
      targetId: listing._id,
      summary: 'Staff edited listing text to remove inappropriate content',
      reason: updates.reason || 'Content moderation edit',
      req,
    });
    return ownerListingSerializer(listing, { includeModeration: true });
  },

  async listDisputedClaims(query) {
    const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20', 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.status) filter.status = query.status;
    else filter.status = 'disputed';

    // FR-ADM-07: Disputed claims oldest first with 48h SLA calculation
    const [docs, total] = await Promise.all([
      Claim.find(filter)
        .select('+privateCluesSnapshot')
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'listing',
          select: '+privateClues',
          populate: { path: 'category', select: 'name slug icon' },
        })
        .populate('claimant', 'displayName email createdAt')
        .populate('finder', 'displayName email createdAt')
        .lean(),
      Claim.countDocuments(filter),
    ]);

    const slaMs = 48 * 60 * 60 * 1000;
    return {
      items: docs.map((d) => {
        const disputeAt = d.dispute?.at ? new Date(d.dispute.at).getTime() : new Date(d.updatedAt).getTime();
        const slaBreached = Date.now() - disputeAt > slaMs;
        return {
          ...claimSerializer(d, { viewerRole: 'admin' }),
          slaBreached,
          disputeAgeHours: Math.round((Date.now() - disputeAt) / 3600000),
        };
      }),
      meta: buildMeta(page, limit, total),
    };
  },

  async resolveDisputedClaim(claimId, staff, { decision, note }, req = null) {
    const claim = await Claim.findById(claimId).populate('listing');
    if (!claim) throw notFoundError('Claim not found.');

    // BR-07: Staff cannot decide claims on their own listing or claims they submitted
    if (String(claim.claimant) === String(staff._id) || String(claim.finder) === String(staff._id)) {
      throw forbidden('Staff cannot resolve claims in which they are a participant.');
    }
    if (claim.status !== 'disputed') {
      throw conflict('Only disputed claims can be resolved by moderators.');
    }

    let nextStatus;
    if (decision === 'uphold_rejection') nextStatus = 'rejected';
    else if (decision === 'overturn_to_accepted') nextStatus = 'accepted';
    else nextStatus = 'info_requested';

    claim.status = nextStatus;
    claim.decisionNote = note;
    claim.dispute.resolvedBy = staff._id;
    claim.dispute.resolution = decision;
    claim.dispute.resolvedAt = new Date();
    if (decision === 'request_more_info') {
      claim.infoRequestMessage = note;
    }

    if (decision === 'overturn_to_accepted' && !claim.conversation) {
      const conv = await Conversation.create({
        context: 'claim',
        listing: claim.listing._id,
        claim: claim._id,
        participants: [claim.claimant, claim.finder],
        lastMessageAt: new Date(),
        lastMessagePreview: 'Moderator approved claim — arrange a safe handover.',
      });
      claim.conversation = conv._id;
    }

    claim.history.push({
      actor: staff._id,
      action: `moderator_${decision}`,
      from: 'disputed',
      to: nextStatus,
      note,
    });
    await claim.save();

    if (decision === 'uphold_rejection') {
      const remainingOpen = await Claim.countDocuments({
        listing: claim.listing._id,
        status: { $in: ['submitted', 'info_requested', 'under_review', 'accepted', 'disputed'] },
      });
      if (remainingOpen === 0 && claim.listing.status === 'claim_pending') {
        await Listing.updateOne({ _id: claim.listing._id }, { $set: { status: 'active' } });
      }
    }

    for (const recipient of [claim.claimant, claim.finder]) {
      await notificationService.create({
        recipient,
        type: 'claim_resolved',
        title: 'Disputed claim decision',
        body: `A moderator reviewed the disputed claim on "${claim.listing.title}" (${decision.replace(/_/g, ' ')}).`,
        link: `/claims/${claim._id}`,
        refs: { claimId: claim._id, listingId: claim.listing._id },
      });
    }

    await recordAudit({
      actor: staff,
      actorRole: staff.role,
      action: `claim_${decision}`,
      targetType: 'claim',
      targetId: claim._id,
      summary: `Moderator resolved disputed claim (${decision})`,
      reason: note,
      req,
    });
    statsCache = null;
    return claimSerializer(claim, { viewerRole: staff.role });
  },

  async listReports(query) {
    const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20', 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.status && query.status !== 'all') filter.status = query.status;
    if (query.targetType) filter.targetType = query.targetType;

    const [docs, total] = await Promise.all([
      Report.find(filter)
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(limit)
        .populate('reporter', 'displayName email')
        .populate('assignedTo', 'displayName')
        .populate('internalNotes.author', 'displayName')
        .lean(),
      Report.countDocuments(filter),
    ]);

    return {
      items: docs.map((r) => ({ ...r, id: String(r._id) })),
      meta: buildMeta(page, limit, total),
    };
  },

  async getReportDetail(reportId, staff, req = null) {
    const report = await Report.findById(reportId)
      .populate('reporter', 'displayName email')
      .populate('assignedTo', 'displayName')
      .populate('internalNotes.author', 'displayName')
      .lean();
    if (!report) throw notFoundError('Report not found.');

    // If report targets a message and staff inspects conversation context, audit it (FR-MSG-03)
    if (report.targetType === 'message' && report.snapshot?.conversationId) {
      await recordAudit({
        actor: staff,
        actorRole: staff.role,
        action: 'view_reported_message_context',
        targetType: 'report',
        targetId: report._id,
        summary: 'Staff opened report involving a private message',
        req,
      });
    }

    return { ...report, id: String(report._id) };
  },

  async updateReport(reportId, staff, { assignToMe, internalNote, status }, req = null) {
    const report = await Report.findById(reportId);
    if (!report) throw notFoundError('Report not found.');

    if (assignToMe) {
      report.assignedTo = staff._id;
      if (report.status === 'open') report.status = 'in_review';
    }
    if (status) report.status = status;
    if (internalNote?.trim()) {
      report.internalNotes.push({ author: staff._id, text: internalNote.trim() });
    }
    await report.save();
    return this.getReportDetail(report._id, staff, req);
  },

  async actOnReport(reportId, staff, { type, note = '', durationDays }, req = null) {
    const report = await Report.findById(reportId);
    if (!report) throw notFoundError('Report not found.');

    let outcomeStatus = 'resolved_action_taken';

    if (type === 'dismiss') {
      outcomeStatus = 'dismissed';
    } else if (type === 'escalate') {
      report.status = 'in_review';
      report.internalNotes.push({ author: staff._id, text: `Escalated to admin: ${note || 'needs admin review'}` });
      await report.save();
      await recordAudit({
        actor: staff,
        actorRole: staff.role,
        action: 'report_escalate',
        targetType: 'report',
        targetId: report._id,
        summary: 'Report escalated to admin',
        reason: note,
        req,
      });
      return this.getReportDetail(report._id, staff, req);
    } else if (type === 'warn') {
      const targetUserId =
        report.targetType === 'user'
          ? report.target
          : report.snapshot?.ownerId || report.snapshot?.senderId;
      if (targetUserId) {
        await notificationService.create({
          recipient: targetUserId,
          type: 'account_notice',
          title: 'Community Guidelines Warning',
          body: note || 'Please review our community safety guidelines. Repeated violations may lead to suspension.',
          link: '/safety',
        });
      }
    } else if (type === 'hide_content') {
      if (report.targetType === 'listing') {
        await this.moderateListingStatus(report.target, staff, 'hide', note || 'Removed following user report', req);
      } else if (report.targetType === 'message') {
        await Message.updateOne({ _id: report.target }, { $set: { flagged: true, body: '[Removed by moderation]' } });
      }
    } else if (type === 'suspend_user') {
      const targetUserId =
        report.targetType === 'user'
          ? report.target
          : report.snapshot?.ownerId || report.snapshot?.senderId;
      if (targetUserId) {
        await this.suspendUser(targetUserId, staff, { reason: note || 'Violation of safety rules', durationDays }, req);
      }
    }

    report.status = outcomeStatus;
    report.action = { type, by: staff._id, at: new Date(), note };
    await report.save();

    // Neutral outcome notification to reporter (FR-RPT-05)
    await notificationService.create({
      recipient: report.reporter,
      type: 'report_outcome',
      title: 'Update on your report',
      body:
        outcomeStatus === 'resolved_action_taken'
          ? 'Thank you for helping keep Lost & Found safe. Action has been taken regarding your report.'
          : 'Your report has been reviewed. No further action was required at this time.',
      link: '/notifications',
      refs: { reportId: report._id },
    });

    await recordAudit({
      actor: staff,
      actorRole: staff.role,
      action: `report_${type}`,
      targetType: 'report',
      targetId: report._id,
      summary: `Moderation action ${type} on ${report.targetType} report`,
      reason: note,
      req,
    });
    statsCache = null;
    return this.getReportDetail(report._id, staff, req);
  },

  async listUsers(query) {
    const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20', 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;
    if (query.q) {
      const rx = { $regex: escapeRegex(String(query.q).trim().slice(0, 60)), $options: 'i' };
      filter.$or = [{ displayName: rx }, { email: rx }];
    }

    const [docs, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(filter),
    ]);

    return {
      items: docs.map((u) => adminUserSerializer(u)),
      meta: buildMeta(page, limit, total),
    };
  },

  async getUserDetail(userId) {
    const user = await User.findById(userId).lean();
    if (!user) throw notFoundError('User not found.');
    const [listingsCount, claimsCount, reportsAgainst] = await Promise.all([
      Listing.countDocuments({ owner: user._id }),
      Claim.countDocuments({ claimant: user._id }),
      Report.countDocuments({ targetType: 'user', target: user._id }),
    ]);
    return adminUserSerializer(user, { listingsCount, claimsCount, reportsAgainst });
  },

  async suspendUser(targetId, staff, { reason, durationDays }, req = null) {
    const user = await User.findById(targetId);
    if (!user) throw notFoundError('User not found.');

    // FR-ADM-11: Cannot suspend self; moderators cannot act on admins
    if (String(user._id) === String(staff._id)) {
      throw forbidden('You cannot suspend your own account.');
    }
    if (staff.role === 'moderator' && user.role !== 'member') {
      throw forbidden('Moderators can only suspend member accounts.');
    }

    user.status = 'suspended';
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.suspension = {
      reason: reason || 'Policy violation',
      until: durationDays ? new Date(Date.now() + durationDays * 86400000) : null,
      by: staff._id,
      at: new Date(),
    };
    await user.save();

    // FR-ADM-12: Hide active listings caused by suspension
    await Listing.updateMany(
      { owner: user._id, status: { $in: ['active', 'pending_review', 'claim_pending'] } },
      {
        $set: {
          status: 'hidden',
          'moderation.previousStatus': 'active',
          'moderation.hiddenBySuspension': true,
          'moderation.hiddenReason': 'Account suspended',
        },
      }
    );

    await notificationService.create({
      recipient: user._id,
      type: 'account_notice',
      title: 'Account suspended',
      body: `Your account has been suspended. Reason: ${user.suspension.reason}.`,
      link: '/contact',
    });

    await recordAudit({
      actor: staff,
      actorRole: staff.role,
      action: 'user_suspend',
      targetType: 'user',
      targetId: user._id,
      summary: `Suspended user ${user.email}`,
      reason: user.suspension.reason,
      req,
    });
    statsCache = null;
    return adminUserSerializer(user);
  },

  async reactivateUser(targetId, staff, req = null) {
    const user = await User.findById(targetId);
    if (!user) throw notFoundError('User not found.');
    if (staff.role === 'moderator' && user.role !== 'member') {
      throw forbidden('Moderators can only reactivate member accounts.');
    }

    user.status = 'active';
    user.suspension = { reason: '', until: null, by: null, at: null };
    await user.save();

    // FR-ADM-12: Restore listings hidden ONLY by suspension
    await Listing.updateMany(
      { owner: user._id, status: 'hidden', 'moderation.hiddenBySuspension': true },
      {
        $set: {
          status: 'active',
          'moderation.hiddenBySuspension': false,
          'moderation.hiddenReason': '',
        },
      }
    );

    await notificationService.create({
      recipient: user._id,
      type: 'account_notice',
      title: 'Account reactivated',
      body: 'Your account has been reactivated. You may now sign in again.',
      link: '/dashboard',
    });

    await recordAudit({
      actor: staff,
      actorRole: staff.role,
      action: 'user_reactivate',
      targetType: 'user',
      targetId: user._id,
      summary: `Reactivated user ${user.email}`,
      req,
    });
    statsCache = null;
    return adminUserSerializer(user);
  },

  async forceLogout(targetId, staff, req = null) {
    const user = await User.findById(targetId);
    if (!user) throw notFoundError('User not found.');
    if (staff.role === 'moderator' && user.role !== 'member') {
      throw forbidden('Moderators can only force logout members.');
    }
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    await recordAudit({
      actor: staff,
      actorRole: staff.role,
      action: 'user_force_logout',
      targetType: 'user',
      targetId: user._id,
      summary: `Forced logout for ${user.email}`,
      req,
    });
    return { forcedLogout: true };
  },

  async changeRole(targetId, admin, role, req = null) {
    if (admin.role !== 'admin') throw forbidden('Only administrators can change roles.');
    const user = await User.findById(targetId);
    if (!user) throw notFoundError('User not found.');
    if (String(user._id) === String(admin._id)) {
      throw forbidden('You cannot change your own role.');
    }
    const prevRole = user.role;
    user.role = role;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await recordAudit({
      actor: admin,
      actorRole: admin.role,
      action: 'user_role_change',
      targetType: 'user',
      targetId: user._id,
      summary: `Changed role for ${user.email} from ${prevRole} to ${role}`,
      req,
    });
    return adminUserSerializer(user);
  },

  async listCategories(activeOnly = false) {
    const filter = activeOnly ? { isActive: true } : {};
    const cats = await Category.find(filter).sort({ order: 1, name: 1 }).lean();
    return cats.map((c) => ({ ...c, id: String(c._id) }));
  },

  async createCategory(admin, data, req = null) {
    const slug = data.name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-');
    const existing = await Category.findOne({ $or: [{ name: data.name }, { slug }] });
    if (existing) throw conflict('Category already exists.');
    const cat = await Category.create({ ...data, slug });
    await recordAudit({
      actor: admin,
      actorRole: admin.role,
      action: 'category_create',
      targetType: 'category',
      targetId: cat._id,
      summary: `Created category "${cat.name}"`,
      req,
    });
    return { ...cat.toObject(), id: String(cat._id) };
  },

  async updateCategory(categoryId, admin, updates, req = null) {
    const cat = await Category.findById(categoryId);
    if (!cat) throw notFoundError('Category not found.');
    if (updates.name !== undefined) {
      cat.name = updates.name;
      cat.slug = updates.name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-');
    }
    if (updates.icon !== undefined) cat.icon = updates.icon;
    if (updates.order !== undefined) cat.order = updates.order;
    if (updates.isActive !== undefined) cat.isActive = updates.isActive;
    await cat.save();
    await recordAudit({
      actor: admin,
      actorRole: admin.role,
      action: 'category_update',
      targetType: 'category',
      targetId: cat._id,
      summary: `Updated category "${cat.name}"`,
      req,
    });
    return { ...cat.toObject(), id: String(cat._id) };
  },

  async updateSettings(admin, updates, req = null) {
    const settings = await settingsService.updateMany(updates, admin._id);
    if (updates.applyToActiveListings && updates.listingExpiryDays) {
      const ms = updates.listingExpiryDays * 86400000;
      const activeListings = await Listing.find({ status: 'active' }).select('_id createdAt');
      for (const l of activeListings) {
        l.expiresAt = new Date(new Date(l.createdAt).getTime() + ms);
        await l.save();
      }
    }
    await recordAudit({
      actor: admin,
      actorRole: admin.role,
      action: 'settings_update',
      targetType: 'setting',
      summary: `Updated platform settings: ${Object.keys(updates).join(', ')}`,
      req,
    });
    return settings;
  },

  async listAuditLogs(query) {
    const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit || '25', 10) || 25));
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.actor && /^[0-9a-fA-F]{24}$/.test(query.actor)) filter.actor = query.actor;
    if (query.action) filter.action = { $regex: escapeRegex(String(query.action).trim().slice(0, 60)), $options: 'i' };
    if (query.targetType) filter.targetType = query.targetType;
    if (query.dateFrom || query.dateTo) {
      filter.createdAt = {};
      if (query.dateFrom) filter.createdAt.$gte = new Date(query.dateFrom);
      if (query.dateTo) filter.createdAt.$lte = new Date(query.dateTo);
    }

    const [docs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('actor', 'displayName email role')
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return {
      items: docs.map((d) => ({ ...d, id: String(d._id) })),
      meta: buildMeta(page, limit, total),
    };
  },

  async listContactMessages(query) {
    const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20', 10) || 20));
    const skip = (page - 1) * limit;
    const filter = {};
    if (query.handled === 'true') filter.handled = true;
    if (query.handled === 'false') filter.handled = false;

    const [docs, total] = await Promise.all([
      ContactMessage.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('handledBy', 'displayName').lean(),
      ContactMessage.countDocuments(filter),
    ]);
    return { items: docs.map((d) => ({ ...d, id: String(d._id) })), meta: buildMeta(page, limit, total) };
  },

  async markContactHandled(id, admin, handled = true) {
    const doc = await ContactMessage.findByIdAndUpdate(
      id,
      { $set: { handled, handledBy: handled ? admin._id : null, handledAt: handled ? new Date() : null } },
      { new: true }
    );
    if (!doc) throw notFoundError('Contact message not found.');
    return { ...doc.toObject(), id: String(doc._id) };
  },
};
