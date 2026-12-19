import Claim from '../models/Claim.js';
import Listing from '../models/Listing.js';
import Conversation from '../models/Conversation.js';
import { runInTransaction } from '../config/db.js';
import {
  badRequest,
  conflict,
  forbidden,
  notFoundError,
} from '../utils/AppError.js';
import { detectSensitiveClaimText } from '../utils/sanitize.js';
import { canTransitionClaim } from '../utils/transitions.js';
import { claimSerializer } from '../serializers/claimSerializer.js';
import { notificationService } from './notificationService.js';
import { storageService } from './storageService.js';
import { recordAudit } from './auditService.js';
import { matchService } from './matchService.js';

const OPEN_CLAIM_STATUSES = ['submitted', 'info_requested', 'under_review', 'accepted', 'disputed'];

export const claimService = {
  async create(listingId, user, data, files = []) {
    const listing = await Listing.findById(listingId).select('+privateClues');
    if (!listing) throw notFoundError('Listing not found.');

    // BR-01 / TC-CLM-01: Owner cannot claim own listing -> 403
    if (String(listing.owner) === String(user._id)) {
      throw forbidden('You cannot submit a claim or offer on your own listing.');
    }

    if (!['active', 'claim_pending'].includes(listing.status)) {
      throw conflict('This listing is not currently accepting claims.');
    }

    // Check sensitive text in statement & answers (FR-CLM-02, TC-CLM-06)
    const sensitiveReason =
      detectSensitiveClaimText(data.statement) ||
      (data.answers || []).map((a) => detectSensitiveClaimText(a.answer)).find(Boolean);
    if (sensitiveReason) {
      throw badRequest(sensitiveReason, [{ field: 'statement', message: sensitiveReason }]);
    }

    // Check duplicate active claim
    const activeExisting = await Claim.findOne({
      listing: listing._id,
      claimant: user._id,
      status: { $in: OPEN_CLAIM_STATUSES },
    });
    if (activeExisting) {
      throw conflict('You already have an active claim on this listing.');
    }

    // FR-CLM-01 / BR-09: Max 2 re-claims after rejection/withdrawal (total 3 attempts max)
    const pastAttempts = await Claim.countDocuments({
      listing: listing._id,
      claimant: user._id,
      status: { $in: ['rejected', 'withdrawn'] },
    });
    if (pastAttempts >= 3) {
      throw conflict('Maximum number of claim attempts reached for this listing.');
    }

    // FR-CLM-05 / BR-09: Max 5 open claims per listing
    const openCount = await Claim.countDocuments({
      listing: listing._id,
      status: { $in: OPEN_CLAIM_STATUSES },
    });
    if (openCount >= 5) {
      throw conflict('This listing currently has the maximum number of open claims under review.');
    }

    if (data.lostListingId) {
      const lostDoc = await Listing.findOne({ _id: data.lostListingId, owner: user._id, type: 'lost' });
      if (!lostDoc) throw badRequest('Linked lost listing must belong to you.');
    }

    // Save optional evidence photos (max 3, restricted visibility via /files/:key)
    const evidencePhotos = [];
    for (let i = 0; i < Math.min(files.length, 3); i++) {
      const f = files[i];
      const saved = await storageService.saveImage(f.buffer, f.verifiedMime, 'Claim evidence photo', true);
      evidencePhotos.push(saved);
    }

    const direction = listing.type === 'lost' ? 'offer' : 'claim';

    const claim = await Claim.create({
      listing: listing._id,
      claimant: user._id,
      finder: listing.owner,
      direction,
      lostListing: data.lostListingId || null,
      statement: data.statement,
      answers: data.answers || [],
      privateCluesSnapshot: listing.privateClues || [],
      evidencePhotos,
      status: 'submitted',
      history: [
        {
          actor: user._id,
          action: direction === 'offer' ? 'offer_submitted' : 'claim_submitted',
          from: null,
          to: 'submitted',
          note: direction === 'offer' ? 'Finder submitted an item-found offer.' : 'Claimant submitted ownership claim.',
        },
      ],
    });

    if (listing.status === 'active') {
      listing.status = 'claim_pending';
      await listing.save();
    }

    // Notify finder without leaking private clue text (TC-NOT-01)
    await notificationService.create({
      recipient: listing.owner,
      type: 'claim_received',
      title: direction === 'offer' ? 'Someone may have found your item' : 'New claim on your found item',
      body: `Someone submitted a ${direction} for "${listing.title}". Review it and compare the details.`,
      link: `/claims/${claim._id}`,
      refs: { listingId: listing._id, claimId: claim._id },
    });

    const populated = await Claim.findById(claim._id)
      .populate('listing')
      .populate('claimant', 'displayName profile.avatarUrl privacy.showDisplayName createdAt')
      .populate('finder', 'displayName profile.avatarUrl privacy.showDisplayName createdAt');

    return claimSerializer(populated, { viewerId: user._id, viewerRole: user.role });
  },

  async list(user, { role = 'claimant', status, page = 1, limit = 12 }) {
    const filter = role === 'finder' ? { finder: user._id } : { claimant: user._id };
    if (status && status !== 'all') filter.status = status;

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      Claim.find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'listing',
          populate: [
            { path: 'category', select: 'name slug icon' },
            { path: 'owner', select: 'displayName profile.avatarUrl privacy.showDisplayName createdAt' },
          ],
        })
        .populate('claimant', 'displayName profile.avatarUrl privacy.showDisplayName createdAt')
        .populate('finder', 'displayName profile.avatarUrl privacy.showDisplayName createdAt')
        .lean(),
      Claim.countDocuments(filter),
    ]);

    return {
      items: docs.map((d) =>
        claimSerializer(d, { viewerId: user._id, viewerRole: user.role, listMode: true })
      ),
      total,
    };
  },

  async getDetail(claimId, user, req = null) {
    const claim = await Claim.findById(claimId)
      .select('+privateCluesSnapshot')
      .populate({
        path: 'listing',
        select: '+privateClues',
        populate: [
          { path: 'category', select: 'name slug icon' },
          { path: 'owner', select: 'displayName profile.avatarUrl privacy.showDisplayName createdAt' },
        ],
      })
      .populate('lostListing')
      .populate('claimant', 'displayName profile.avatarUrl privacy.showDisplayName createdAt')
      .populate('finder', 'displayName profile.avatarUrl privacy.showDisplayName createdAt')
      .populate('history.actor', 'displayName');

    if (!claim) throw notFoundError('Claim not found.');

    const isClaimant = String(claim.claimant._id) === String(user._id);
    const isFinder = String(claim.finder._id) === String(user._id);
    const isStaff = user.role === 'moderator' || user.role === 'admin';

    // FR-CLM-16 / TC-CLM-02: return 404 to unauthorized third parties
    if (!isClaimant && !isFinder && !isStaff) {
      throw notFoundError('Claim not found.');
    }

    // Auto-transition submitted -> under_review when finder opens it first time (Section 8.2)
    if (isFinder && claim.status === 'submitted') {
      claim.status = 'under_review';
      claim.history.push({
        actor: user._id,
        action: 'opened_for_review',
        from: 'submitted',
        to: 'under_review',
        note: 'Finder opened claim for verification.',
      });
      await claim.save();
    }

    // Staff access to private claim details is audited (FR-CLM-11)
    if (isStaff && !isClaimant && !isFinder) {
      await recordAudit({
        actor: user,
        actorRole: user.role,
        action: 'view_claim_evidence',
        targetType: 'claim',
        targetId: claim._id,
        summary: `Staff viewed claim ${claim._id} on listing ${claim.listing?._id}`,
        req,
      });
    }

    return claimSerializer(claim, { viewerId: user._id, viewerRole: user.role });
  },

  async requestInfo(claimId, user, { message }) {
    const claim = await Claim.findById(claimId).populate('listing', 'title');
    if (!claim) throw notFoundError('Claim not found.');
    if (String(claim.finder) !== String(user._id)) throw notFoundError('Claim not found.');

    if (!canTransitionClaim(claim.status, 'info_requested')) {
      throw conflict(`Cannot request info when claim is '${claim.status}'.`);
    }

    const prev = claim.status;
    claim.status = 'info_requested';
    claim.infoRequestMessage = message;
    claim.history.push({
      actor: user._id,
      action: 'request_info',
      from: prev,
      to: 'info_requested',
      note: message,
    });
    await claim.save();

    await notificationService.create({
      recipient: claim.claimant,
      type: 'claim_info_requested',
      title: 'More information needed',
      body: `The finder asked for more details about your claim on "${claim.listing?.title}".`,
      link: `/claims/${claim._id}`,
      refs: { claimId: claim._id, listingId: claim.listing?._id },
    });

    return this.getDetail(claim._id, user);
  },

  async respondInfo(claimId, user, { answer }) {
    const claim = await Claim.findById(claimId).populate('listing', 'title');
    if (!claim) throw notFoundError('Claim not found.');
    if (String(claim.claimant) !== String(user._id)) throw notFoundError('Claim not found.');

    const sensitive = detectSensitiveClaimText(answer);
    if (sensitive) throw badRequest(sensitive, [{ field: 'answer', message: sensitive }]);

    if (claim.status !== 'info_requested') {
      throw conflict('No additional information is currently requested on this claim.');
    }

    claim.status = 'under_review';
    claim.supplementaryAnswer = answer;
    claim.history.push({
      actor: user._id,
      action: 'respond_info',
      from: 'info_requested',
      to: 'under_review',
      note: 'Claimant provided supplementary verification details.',
    });
    await claim.save();

    await notificationService.create({
      recipient: claim.finder,
      type: 'claim_updated',
      title: 'Claimant responded with details',
      body: `The claimant replied to your information request on "${claim.listing?.title}".`,
      link: `/claims/${claim._id}`,
      refs: { claimId: claim._id, listingId: claim.listing?._id },
    });

    return this.getDetail(claim._id, user);
  },

  async accept(claimId, user, { note = '' }) {
    const claim = await Claim.findById(claimId).populate('listing');
    if (!claim) throw notFoundError('Claim not found.');
    if (String(claim.finder) !== String(user._id)) throw notFoundError('Claim not found.');

    // Idempotent if already accepted (Section 7.12, TC-CLM-03)
    if (claim.status === 'accepted') {
      return this.getDetail(claim._id, user);
    }

    if (!canTransitionClaim(claim.status, 'accepted')) {
      throw conflict(`Cannot accept claim from '${claim.status}' status.`);
    }

    let otherClaimantsToNotify = [];

    await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const prev = claim.status;
      claim.status = 'accepted';
      claim.decisionNote = note;
      claim.history.push({
        actor: user._id,
        action: 'accept_claim',
        from: prev,
        to: 'accepted',
        note: note || 'Finder accepted ownership claim.',
      });

      // Open or reuse private claim conversation (FR-CLM-08)
      let conv = await Conversation.findOne({
        listing: claim.listing._id,
        claim: claim._id,
      });
      if (!conv) {
        const created = await Conversation.create(
          [
            {
              context: 'claim',
              listing: claim.listing._id,
              claim: claim._id,
              participants: [claim.claimant, claim.finder],
              lastMessageAt: new Date(),
              lastMessagePreview: 'Claim accepted — arrange a safe public handover.',
            },
          ],
          opts
        );
        conv = created[0];
      }
      claim.conversation = conv._id;
      await claim.save(opts);

      // Auto-reject other open claims on the same listing (FR-CLM-05, TC-CLM-03)
      const others = await Claim.find({
        listing: claim.listing._id,
        _id: { $ne: claim._id },
        status: { $in: ['submitted', 'info_requested', 'under_review'] },
      });

      for (const other of others) {
        const otherPrev = other.status;
        other.status = 'rejected';
        other.rejectionReason = 'other';
        other.decisionNote = 'Another claim was accepted';
        other.rejectedAt = new Date();
        other.history.push({
          actor: user._id,
          action: 'auto_rejected',
          from: otherPrev,
          to: 'rejected',
          note: 'Another claim was accepted',
        });
        await other.save(opts);
        otherClaimantsToNotify.push(other);
      }
    });

    await notificationService.create({
      recipient: claim.claimant,
      type: 'claim_accepted',
      title: 'Your claim was accepted',
      body: `Your claim on "${claim.listing.title}" was accepted! Please arrange a safe handover in the private chat.`,
      link: `/messages/${claim.conversation}`,
      refs: { claimId: claim._id, listingId: claim.listing._id, conversationId: claim.conversation },
    });

    for (const other of otherClaimantsToNotify) {
      await notificationService.create({
        recipient: other.claimant,
        type: 'claim_rejected',
        title: 'Your claim was not accepted',
        body: `Another claim was accepted for "${claim.listing.title}".`,
        link: `/claims/${other._id}`,
        refs: { claimId: other._id, listingId: claim.listing._id },
      });
    }

    return this.getDetail(claim._id, user);
  },

  async reject(claimId, user, { reasonCategory, note = '' }) {
    const claim = await Claim.findById(claimId).populate('listing');
    if (!claim) throw notFoundError('Claim not found.');
    if (String(claim.finder) !== String(user._id)) throw notFoundError('Claim not found.');

    // Idempotent if already rejected
    if (claim.status === 'rejected') {
      return this.getDetail(claim._id, user);
    }

    if (!canTransitionClaim(claim.status, 'rejected')) {
      throw conflict(`Cannot reject claim from '${claim.status}' status.`);
    }

    const prev = claim.status;
    claim.status = 'rejected';
    claim.rejectionReason = reasonCategory;
    claim.decisionNote = note;
    claim.rejectedAt = new Date();
    claim.history.push({
      actor: user._id,
      action: 'reject_claim',
      from: prev,
      to: 'rejected',
      note: `${reasonCategory}${note ? `: ${note}` : ''}`,
    });
    await claim.save();

    // Revert listing to active if no open claims remain (Section 8.1)
    const remainingOpen = await Claim.countDocuments({
      listing: claim.listing._id,
      status: { $in: OPEN_CLAIM_STATUSES },
    });
    if (remainingOpen === 0 && claim.listing.status === 'claim_pending') {
      await Listing.updateOne({ _id: claim.listing._id }, { $set: { status: 'active' } });
    }

    await notificationService.create({
      recipient: claim.claimant,
      type: 'claim_rejected',
      title: 'Your claim was not accepted',
      body: `The details did not match for "${claim.listing.title}". You may dispute within 7 days.`,
      link: `/claims/${claim._id}`,
      refs: { claimId: claim._id, listingId: claim.listing._id },
    });

    return this.getDetail(claim._id, user);
  },

  async dispute(claimId, user, { reason }) {
    const claim = await Claim.findById(claimId).populate('listing', 'title');
    if (!claim) throw notFoundError('Claim not found.');
    if (String(claim.claimant) !== String(user._id)) throw notFoundError('Claim not found.');

    if (claim.status !== 'rejected') {
      throw conflict('Only rejected claims can be disputed.');
    }
    if (claim.dispute?.at) {
      throw conflict('A rejected claim can only be disputed once.');
    }

    // FR-CLM-09 / BR-08 / TC-CLM-04: within 7 days
    const refTime = claim.rejectedAt ? new Date(claim.rejectedAt).getTime() : new Date(claim.updatedAt).getTime();
    const daysSince = (Date.now() - refTime) / (1000 * 60 * 60 * 24);
    if (daysSince > 7) {
      throw conflict('The 7-day window to dispute this rejection has expired.');
    }

    claim.status = 'disputed';
    claim.dispute = {
      by: user._id,
      escalatedBy: 'claimant',
      reason,
      at: new Date(),
    };
    claim.history.push({
      actor: user._id,
      action: 'dispute_claim',
      from: 'rejected',
      to: 'disputed',
      note: reason,
    });
    await claim.save();

    await Listing.updateOne(
      { _id: claim.listing._id, status: 'active' },
      { $set: { status: 'claim_pending' } }
    );

    await notificationService.notifyStaff({
      type: 'claim_disputed',
      title: 'Disputed claim requires review',
      body: `A claim on "${claim.listing?.title}" was disputed and awaits moderator review.`,
      link: `/admin/claims`,
      refs: { claimId: claim._id, listingId: claim.listing?._id },
    });
    await notificationService.create({
      recipient: claim.finder,
      type: 'claim_disputed',
      title: 'Claim disputed',
      body: `The claimant disputed the rejection on "${claim.listing?.title}". Moderators will review it.`,
      link: `/claims/${claim._id}`,
      refs: { claimId: claim._id, listingId: claim.listing?._id },
    });

    return this.getDetail(claim._id, user);
  },

  async escalate(claimId, user, { reason }) {
    const claim = await Claim.findById(claimId).populate('listing', 'title');
    if (!claim) throw notFoundError('Claim not found.');
    if (String(claim.finder) !== String(user._id)) throw notFoundError('Claim not found.');

    if (!['submitted', 'under_review', 'info_requested'].includes(claim.status)) {
      throw conflict('Only active claims in review can be escalated.');
    }

    const prev = claim.status;
    claim.status = 'disputed';
    claim.dispute = {
      by: user._id,
      escalatedBy: 'finder',
      reason,
      at: new Date(),
    };
    claim.history.push({
      actor: user._id,
      action: 'escalate_claim',
      from: prev,
      to: 'disputed',
      note: reason,
    });
    await claim.save();

    await notificationService.notifyStaff({
      type: 'claim_disputed',
      title: 'Finder escalated claim to moderators',
      body: `A finder escalated a claim on "${claim.listing?.title}" for review.`,
      link: `/admin/claims`,
      refs: { claimId: claim._id, listingId: claim.listing?._id },
    });

    return this.getDetail(claim._id, user);
  },

  async withdraw(claimId, user) {
    const claim = await Claim.findById(claimId).populate('listing');
    if (!claim) throw notFoundError('Claim not found.');
    if (String(claim.claimant) !== String(user._id)) throw notFoundError('Claim not found.');

    if (!canTransitionClaim(claim.status, 'withdrawn')) {
      throw conflict(`Cannot withdraw claim in '${claim.status}' status.`);
    }

    const prev = claim.status;
    claim.status = 'withdrawn';
    claim.history.push({
      actor: user._id,
      action: 'withdraw_claim',
      from: prev,
      to: 'withdrawn',
      note: 'Claimant withdrew the claim.',
    });
    await claim.save();

    const remainingOpen = await Claim.countDocuments({
      listing: claim.listing._id,
      status: { $in: OPEN_CLAIM_STATUSES },
    });
    if (remainingOpen === 0 && claim.listing.status === 'claim_pending') {
      await Listing.updateOne({ _id: claim.listing._id }, { $set: { status: 'active' } });
    }

    return this.getDetail(claim._id, user);
  },

  async confirmHandover(claimId, user) {
    const claim = await Claim.findById(claimId).populate('listing');
    if (!claim) throw notFoundError('Claim not found.');

    const isClaimant = String(claim.claimant) === String(user._id);
    const isFinder = String(claim.finder) === String(user._id);
    if (!isClaimant && !isFinder) throw notFoundError('Claim not found.');

    // Idempotent if already completed (Section 7.12)
    if (claim.status === 'completed') {
      return this.getDetail(claim._id, user);
    }
    if (claim.status !== 'accepted') {
      throw conflict('Handover can only be confirmed after the claim is accepted.');
    }

    let bothConfirmedNow = false;

    await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      if (isFinder && !claim.handover.finderConfirmedAt) {
        claim.handover.finderConfirmedAt = new Date();
        claim.history.push({
          actor: user._id,
          action: 'finder_confirmed_handover',
          from: 'accepted',
          to: 'accepted',
          note: 'Finder confirmed offline handover.',
        });
      }
      if (isClaimant && !claim.handover.claimantConfirmedAt) {
        claim.handover.claimantConfirmedAt = new Date();
        claim.history.push({
          actor: user._id,
          action: 'claimant_confirmed_handover',
          from: 'accepted',
          to: 'accepted',
          note: 'Claimant confirmed receiving the item.',
        });
      }

      if (claim.handover.finderConfirmedAt && claim.handover.claimantConfirmedAt) {
        bothConfirmedNow = true;
        claim.status = 'completed';
        claim.history.push({
          actor: user._id,
          action: 'handover_completed',
          from: 'accepted',
          to: 'completed',
          note: 'Both parties confirmed return. Listing marked resolved.',
        });

        await Listing.updateOne(
          { _id: claim.listing._id },
          {
            $set: {
              status: 'resolved',
              resolvedAt: new Date(),
              resolvedClaim: claim._id,
            },
          },
          opts
        );

        // Also mark linked lost listing resolved (FR-CLM-14)
        if (claim.lostListing) {
          await Listing.updateOne(
            { _id: claim.lostListing },
            {
              $set: {
                status: 'resolved',
                resolvedAt: new Date(),
                resolvedClaim: claim._id,
              },
            },
            opts
          );
        }
      }

      await claim.save(opts);
    });

    if (bothConfirmedNow) {
      await matchService.markStaleForListing(claim.listing._id);
      if (claim.lostListing) await matchService.markStaleForListing(claim.lostListing);

      for (const recipient of [claim.finder, claim.claimant]) {
        await notificationService.create({
          recipient,
          type: 'claim_resolved',
          title: 'Item return completed',
          body: `Handover for "${claim.listing.title}" is confirmed by both parties. Listing resolved!`,
          link: `/claims/${claim._id}`,
          refs: { claimId: claim._id, listingId: claim.listing._id },
        });
      }
    } else {
      const otherParty = isFinder ? claim.claimant : claim.finder;
      await notificationService.create({
        recipient: otherParty,
        type: 'handover_reminder',
        title: 'Please confirm item handover',
        body: `The other party confirmed the handover for "${claim.listing.title}". Please confirm once complete.`,
        link: `/claims/${claim._id}`,
        refs: { claimId: claim._id, listingId: claim.listing._id },
      });
    }

    return this.getDetail(claim._id, user);
  },
};
