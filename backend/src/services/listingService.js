import Listing from '../models/Listing.js';
import Category from '../models/Category.js';
import Claim from '../models/Claim.js';
import User from '../models/User.js';
import { escapeRegex, makeListingSlug, shouldFlagAutoModeration } from '../utils/sanitize.js';
import { badRequest, conflict, forbidden, notFoundError } from '../utils/AppError.js';
import { ownerListingSerializer, publicListingSerializer } from '../serializers/listingSerializer.js';
import { storageService } from './storageService.js';
import { settingsService } from './settingsService.js';
import { matchService } from './matchService.js';
import { buildMeta } from '../utils/response.js';
import { env } from '../config/env.js';

export const listingService = {
  async create(user, data, files = []) {
    // Check category exists and is active (DR-01)
    const category = await Category.findOne({ _id: data.category, isActive: true });
    if (!category) {
      throw badRequest('Selected category is invalid or inactive.', [
        { field: 'category', message: 'Please choose an active category.' },
      ]);
    }

    // Rate/volume caps: 10 per 24h and 50 active per member (FR-LST-06)
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [recentCount, activeCount] = await Promise.all([
      Listing.countDocuments({ owner: user._id, createdAt: { $gte: dayAgo } }),
      Listing.countDocuments({ owner: user._id, status: { $in: ['active', 'pending_review', 'claim_pending'] } }),
    ]);
    if (recentCount >= 10) {
      throw conflict('Daily listing limit reached (10 reports per 24 hours).');
    }
    if (activeCount >= 50) {
      throw conflict('Active listing limit reached (50 active listings maximum).');
    }

    // Duplicate warning check within 24h (FR-LST-17)
    const duplicate = await Listing.findOne({
      owner: user._id,
      title: data.title,
      category: category._id,
      createdAt: { $gte: dayAgo },
    }).lean();

    // Process uploaded photos via StorageService (max 5)
    const photos = [];
    for (let i = 0; i < Math.min(files.length, 5); i++) {
      const f = files[i];
      const alt = data.photoAlts?.[i] || '';
      const saved = await storageService.saveImage(f.buffer, f.verifiedMime, alt, false);
      photos.push(saved);
    }

    const expiryDays = (await settingsService.get('listingExpiryDays')) || 90;
    const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);

    const flagged = shouldFlagAutoModeration({
      title: data.title,
      description: data.description,
    });

    const listing = await Listing.create({
      type: data.type,
      title: data.title,
      slug: makeListingSlug(data.title),
      category: category._id,
      description: data.description,
      brand: data.brand || '',
      colors: data.colors || [],
      distinguishingFeatures: data.distinguishingFeatures || '',
      privateClues: data.privateClues || [],
      eventDate: new Date(data.eventDate),
      location: {
        city: data.location.city,
        area: data.location.area || '',
      },
      exactLocationNote: data.exactLocationNote || '',
      photos,
      status: flagged ? 'pending_review' : 'active',
      moderation: { flagged },
      owner: user._id,
      expiresAt,
    });

    // Asynchronously evaluate match suggestions without blocking response (FR-MAT-01, NFR-PERF-07)
    if (listing.status === 'active' && !env.isTest) {
      setImmediate(() => {
        matchService.evaluateForListing(listing._id).catch(() => {});
      });
    } else if (listing.status === 'active') {
      await matchService.evaluateForListing(listing._id);
    }

    const populated = await Listing.findById(listing._id)
      .select('+privateClues +exactLocationNote')
      .populate('category', 'name slug icon')
      .populate('owner', 'displayName profile.avatarUrl privacy createdAt');

    return {
      listing: ownerListingSerializer(populated),
      duplicateWarning: Boolean(duplicate),
    };
  },

  async search(query, viewerId = null) {
    const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
    const rawLimit = parseInt(query.limit || '12', 10) || 12;
    const limit = Math.min(48, Math.max(6, rawLimit));
    const skip = (page - 1) * limit;

    const filter = { isArchived: false };

    if (query.type && ['lost', 'found'].includes(query.type)) {
      filter.type = query.type;
    }

    if (query.category && /^[0-9a-fA-F]{24}$/.test(query.category)) {
      filter.category = query.category;
    } else if (query.category) {
      const cat = await Category.findOne({ slug: String(query.category).toLowerCase() }).lean();
      if (cat) filter.category = cat._id;
      else return { items: [], meta: buildMeta(page, limit, 0) };
    }

    // Status filter: default active & claim_pending (FR-SRC-03); never hidden/pending_review
    const publicStatuses = ['active', 'claim_pending', 'resolved', 'expired'];
    if (query.status && publicStatuses.includes(query.status)) {
      filter.status = query.status;
    } else {
      filter.status = { $in: ['active', 'claim_pending'] };
    }

    if (query.city) {
      filter['location.city'] = { $regex: escapeRegex(String(query.city).trim().slice(0, 60)), $options: 'i' };
    }
    if (query.area) {
      filter['location.area'] = { $regex: escapeRegex(String(query.area).trim().slice(0, 60)), $options: 'i' };
    }
    if (query.color) {
      filter.colors = String(query.color).toLowerCase();
    }
    if (query.dateFrom || query.dateTo) {
      filter.eventDate = {};
      if (query.dateFrom && !Number.isNaN(Date.parse(query.dateFrom))) {
        filter.eventDate.$gte = new Date(query.dateFrom);
      }
      if (query.dateTo && !Number.isNaN(Date.parse(query.dateTo))) {
        const end = new Date(query.dateTo);
        if (/^\d{4}-\d{2}-\d{2}$/.test(String(query.dateTo).trim())) {
          end.setUTCHours(23, 59, 59, 999);
        }
        filter.eventDate.$lte = end;
      }
      if (!Object.keys(filter.eventDate).length) delete filter.eventDate;
    }

    // Exclude listings whose owner is suspended or deactivated (FR-SRC-09)
    const inactiveOwners = await User.find({ status: { $ne: 'active' } }).select('_id').lean();
    if (inactiveOwners.length > 0) {
      filter.owner = { $nin: inactiveOwners.map((u) => u._id) };
    }

    const q = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';
    let sortSpec = { createdAt: -1 };
    let projection = undefined;

    if (q) {
      filter.$text = { $search: q };
      if (query.sort === 'relevance' || !query.sort) {
        projection = { score: { $meta: 'textScore' } };
        sortSpec = { score: { $meta: 'textScore' }, createdAt: -1 };
      }
    }
    if (query.sort === 'eventDate') {
      sortSpec = { eventDate: -1, createdAt: -1 };
    } else if (query.sort === 'newest') {
      sortSpec = { createdAt: -1 };
    }

    const [docs, total] = await Promise.all([
      Listing.find(filter, projection)
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .maxTimeMS(5000)
        .populate('category', 'name slug icon')
        .populate('owner', 'displayName profile.avatarUrl privacy.showDisplayName createdAt')
        .lean(),
      Listing.countDocuments(filter).maxTimeMS(5000),
    ]);

    return {
      items: docs.map((d) => publicListingSerializer(d, { viewerId, isSearch: true })),
      meta: buildMeta(page, limit, total),
    };
  },

  async getRecent(viewerId = null) {
    const inactiveOwners = await User.find({ status: { $ne: 'active' } }).select('_id').lean();
    const filter = {
      status: { $in: ['active', 'claim_pending'] },
      isArchived: false,
      ...(inactiveOwners.length ? { owner: { $nin: inactiveOwners.map((u) => u._id) } } : {}),
    };
    const docs = await Listing.find(filter)
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('category', 'name slug icon')
      .populate('owner', 'displayName profile.avatarUrl privacy.showDisplayName createdAt')
      .lean();
    return docs.map((d) => publicListingSerializer(d, { viewerId, isSearch: true }));
  },

  async getPublicDetail(slugOrId, viewer = null) {
    const query = /^[0-9a-fA-F]{24}$/.test(slugOrId) ? { _id: slugOrId } : { slug: slugOrId };
    const listing = await Listing.findOne(query)
      .populate('category', 'name slug icon')
      .populate('owner', 'displayName profile.avatarUrl privacy createdAt status')
      .lean();

    if (!listing) throw notFoundError('Listing not found.');

    const viewerId = viewer?._id ? String(viewer._id) : null;
    const isOwner = Boolean(viewerId && String(listing.owner?._id) === viewerId);
    const isStaff = viewer?.role === 'moderator' || viewer?.role === 'admin';

    // Hidden / pending_review only visible to owner or staff (FR-LST-19)
    if (['hidden', 'pending_review'].includes(listing.status) && !isOwner && !isStaff) {
      throw notFoundError('Listing not found.');
    }
    if (listing.owner?.status !== 'active' && !isOwner && !isStaff) {
      throw notFoundError('Listing not found.');
    }

    // Increment view count (non-blocking)
    Listing.updateOne({ _id: listing._id }, { $inc: { viewCount: 1 } }).catch(() => {});

    let hasClaimed = false;
    if (viewerId && !isOwner) {
      const existingClaim = await Claim.exists({
        listing: listing._id,
        claimant: viewerId,
        status: { $in: ['submitted', 'info_requested', 'under_review', 'accepted', 'disputed'] },
      });
      hasClaimed = Boolean(existingClaim);
    }

    const dto = publicListingSerializer(listing, { viewerId, hasClaimed, isSearch: false });
    if (isOwner && listing.status === 'hidden') {
      dto.hiddenReason = listing.moderation?.hiddenReason || '';
    }
    return dto;
  },

  async getPrivateDetail(listingId, user) {
    const listing = await Listing.findById(listingId)
      .select('+privateClues +exactLocationNote')
      .populate('category', 'name slug icon')
      .populate('owner', 'displayName profile.avatarUrl privacy createdAt');

    if (!listing) throw notFoundError('Listing not found.');
    const isOwner = String(listing.owner?._id) === String(user._id);
    const isStaff = user.role === 'moderator' || user.role === 'admin';
    if (!isOwner && !isStaff) {
      throw notFoundError('Listing not found.');
    }
    return ownerListingSerializer(listing, { includeModeration: isStaff });
  },

  async getMyListings(userId, { status, page = 1, limit = 12 }) {
    const filter = { owner: userId };
    if (status === 'archived') {
      filter.isArchived = true;
    } else if (status && status !== 'all') {
      filter.status = status;
      filter.isArchived = false;
    }
    const skip = (page - 1) * limit;

    const [docs, total, countsAgg] = await Promise.all([
      Listing.find(filter)
        .select('+privateClues +exactLocationNote')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('category', 'name slug icon')
        .populate('owner', 'displayName profile.avatarUrl privacy createdAt')
        .lean(),
      Listing.countDocuments(filter),
      Listing.aggregate([
        { $match: { owner: userId, deletedAt: null } },
        {
          $group: {
            _id: { status: '$status', isArchived: '$isArchived' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const counts = {
      active: 0,
      pending_review: 0,
      claim_pending: 0,
      resolved: 0,
      closed: 0,
      expired: 0,
      hidden: 0,
      archived: 0,
    };
    for (const row of countsAgg) {
      if (row._id.isArchived) {
        counts.archived += row.count;
      } else if (counts[row._id.status] !== undefined) {
        counts[row._id.status] += row.count;
      }
    }

    return {
      items: docs.map((d) => ownerListingSerializer(d)),
      counts,
      meta: buildMeta(page, limit, total),
    };
  },

  async update(listingId, user, updates, files = []) {
    const listing = await Listing.findById(listingId).select('+privateClues +exactLocationNote');
    if (!listing) throw notFoundError('Listing not found.');

    if (String(listing.owner) !== String(user._id)) {
      throw forbidden('You can only edit your own listings.');
    }

    if (!['active', 'pending_review', 'claim_pending'].includes(listing.status)) {
      throw conflict(`Listings in '${listing.status}' status cannot be edited.`);
    }

    if (updates.category) {
      const cat = await Category.findOne({ _id: updates.category, isActive: true });
      if (!cat) throw badRequest('Selected category is invalid or inactive.');
      listing.category = cat._id;
    }

    const editableFields = [
      'title',
      'description',
      'brand',
      'colors',
      'distinguishingFeatures',
      'privateClues',
      'exactLocationNote',
    ];
    for (const field of editableFields) {
      if (updates[field] !== undefined) {
        if (field === 'privateClues' && listing.type === 'found' && updates.privateClues.length < 1) {
          throw badRequest('Found listings must keep at least one private verification clue.');
        }
        listing[field] = updates[field];
      }
    }
    if (updates.eventDate) listing.eventDate = new Date(updates.eventDate);
    if (updates.location) {
      listing.location = {
        city: updates.location.city,
        area: updates.location.area || '',
      };
    }

    // Remove requested photos
    if (updates.removePhotoKeys?.length) {
      const removeSet = new Set(updates.removePhotoKeys);
      const remaining = [];
      for (const p of listing.photos) {
        if (removeSet.has(p.storageKey)) {
          await storageService.deleteImage(p.storageKey);
        } else {
          remaining.push(p);
        }
      }
      listing.photos = remaining;
    }

    // Reorder existing photos if requested
    if (updates.photoOrder?.length) {
      const byKey = new Map(listing.photos.map((p) => [p.storageKey, p]));
      const ordered = updates.photoOrder.map((k) => byKey.get(k)).filter(Boolean);
      const remaining = listing.photos.filter((p) => !updates.photoOrder.includes(p.storageKey));
      listing.photos = [...ordered, ...remaining];
    }

    // Add newly uploaded photos up to 5 total
    if (files.length > 0) {
      const available = 5 - listing.photos.length;
      if (files.length > available) {
        throw badRequest(`You can add at most ${available} more photo(s) (maximum 5 total).`);
      }
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const alt = updates.photoAlts?.[i] || '';
        const saved = await storageService.saveImage(f.buffer, f.verifiedMime, alt, false);
        listing.photos.push(saved);
      }
    }

    await listing.save();

    if (listing.status === 'active') {
      matchService.evaluateForListing(listing._id).catch(() => {});
    }

    const populated = await Listing.findById(listing._id)
      .select('+privateClues +exactLocationNote')
      .populate('category', 'name slug icon')
      .populate('owner', 'displayName profile.avatarUrl privacy createdAt');

    return ownerListingSerializer(populated);
  },

  async close(listingId, user, reason) {
    const listing = await Listing.findById(listingId);
    if (!listing) throw notFoundError('Listing not found.');
    if (String(listing.owner) !== String(user._id)) throw forbidden('Only the owner can close this listing.');
    if (listing.status !== 'active') {
      throw conflict(`Only active listings can be closed (current: ${listing.status}).`);
    }
    const acceptedClaim = await Claim.exists({ listing: listing._id, status: 'accepted' });
    if (acceptedClaim) {
      throw conflict('Cannot close listing while an accepted claim is awaiting handover confirmation.');
    }

    listing.status = 'closed';
    listing.closeReason = reason;
    listing.closedAt = new Date();
    await listing.save();
    await matchService.markStaleForListing(listing._id);
    return ownerListingSerializer(listing);
  },

  async renew(listingId, user) {
    const listing = await Listing.findById(listingId);
    if (!listing) throw notFoundError('Listing not found.');
    if (String(listing.owner) !== String(user._id)) throw forbidden('Only the owner can renew this listing.');
    if (!['active', 'expired'].includes(listing.status)) {
      throw conflict(`Only active or expired listings can be renewed (current: ${listing.status}).`);
    }
    const maxRenewals = (await settingsService.get('maxRenewals')) ?? 3;
    if ((listing.renewCount || 0) >= maxRenewals) {
      throw conflict(`Maximum renewal limit (${maxRenewals}) reached.`);
    }
    const expiryDays = (await settingsService.get('listingExpiryDays')) || 90;
    listing.status = 'active';
    listing.expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);
    listing.expiryReminderSent = false;
    listing.renewCount = (listing.renewCount || 0) + 1;
    await listing.save();
    matchService.evaluateForListing(listing._id).catch(() => {});
    return ownerListingSerializer(listing);
  },

  async setArchive(listingId, user, archive) {
    const listing = await Listing.findById(listingId);
    if (!listing) throw notFoundError('Listing not found.');
    if (String(listing.owner) !== String(user._id)) throw forbidden('Only the owner can archive this listing.');
    if (archive && !['closed', 'expired', 'resolved'].includes(listing.status)) {
      throw conflict('Only closed, expired, or resolved listings can be archived.');
    }
    listing.isArchived = Boolean(archive);
    await listing.save();
    return ownerListingSerializer(listing);
  },

  async softDelete(listingId, user) {
    const listing = await Listing.findById(listingId);
    if (!listing) throw notFoundError('Listing not found.');
    const isStaff = user.role === 'moderator' || user.role === 'admin';
    if (String(listing.owner) !== String(user._id) && !isStaff) {
      throw forbidden('Not authorized to delete this listing.');
    }
    const acceptedInProgress = await Claim.exists({ listing: listing._id, status: 'accepted' });
    if (acceptedInProgress) {
      throw conflict('Cannot delete a listing with an accepted claim in progress.');
    }
    listing.deletedAt = new Date();
    await listing.save();
    await matchService.markStaleForListing(listing._id);
    return { deleted: true };
  },
};
