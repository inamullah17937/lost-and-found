import Listing from '../models/Listing.js';
import MatchSuggestion from '../models/MatchSuggestion.js';
import Notification from '../models/Notification.js';
import { settingsService } from './settingsService.js';
import { notificationService } from './notificationService.js';
import { publicListingSerializer } from '../serializers/listingSerializer.js';
import { forbidden, notFoundError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'near', 'by', 'is', 'was', 'it', 'my', 'i', 'lost', 'found', 'item', 'very',
]);

const lightStem = (word) => {
  if (word.length <= 3) return word;
  return word.replace(/(ing|ed|es|s)$/, '');
};

export const tokenize = (text = '') => {
  const words = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    .map(lightStem);
  return new Set(words);
};

export const jaccardSimilarity = (setA, setB) => {
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
};

/**
 * Deterministic rule-based scoring model (SRS Section 4.7.1).
 * Evaluates a (lostListing, foundListing) pair. Never uses privateClues!
 */
export const computeMatchScore = (lostListing, foundListing) => {
  // Rule 1: Category (mandatory 30 pts)
  const lostCat = String(lostListing.category?._id || lostListing.category);
  const foundCat = String(foundListing.category?._id || foundListing.category);
  if (lostCat !== foundCat) return { score: 0, reasons: [] };

  // Owners must differ (BR-01)
  const lostOwner = String(lostListing.owner?._id || lostListing.owner);
  const foundOwner = String(foundListing.owner?._id || foundListing.owner);
  if (lostOwner === foundOwner) return { score: 0, reasons: [] };

  // Date window check: |diff| <= 30 days, and found date should not precede lost date by >2 days
  const lostTime = new Date(lostListing.eventDate).getTime();
  const foundTime = new Date(foundListing.eventDate).getTime();
  const diffDaysSigned = (foundTime - lostTime) / (1000 * 60 * 60 * 24);
  if (diffDaysSigned < -2 || Math.abs(diffDaysSigned) > 30) {
    return { score: 0, reasons: [] };
  }

  let score = 30;
  const reasons = ['Same category'];

  // Rule 2: Keywords Jaccard similarity on title + distinguishingFeatures (0 to 25)
  const tokensA = tokenize(`${lostListing.title} ${lostListing.distinguishingFeatures || ''}`);
  const tokensB = tokenize(`${foundListing.title} ${foundListing.distinguishingFeatures || ''}`);
  const sim = jaccardSimilarity(tokensA, tokensB);
  const kwPts = Math.round(sim * 25);
  if (kwPts > 0) {
    score += kwPts;
    reasons.push('Matching keywords');
  }

  // Rule 3: Shared colour (10 pts)
  const colorsA = new Set((lostListing.colors || []).map((c) => c.toLowerCase()));
  const sharedColors = (foundListing.colors || []).filter((c) => colorsA.has(c.toLowerCase()));
  if (sharedColors.length > 0) {
    score += 10;
    reasons.push(`Shared colour: ${sharedColors[0]}`);
  }

  // Rule 4: Same brand case-insensitive when both supplied (15 pts)
  const brandA = (lostListing.brand || '').trim().toLowerCase();
  const brandB = (foundListing.brand || '').trim().toLowerCase();
  if (brandA && brandB && brandA === brandB) {
    score += 15;
    reasons.push(`Same brand: ${foundListing.brand}`);
  }

  // Rule 5: Date proximity (within 3d=10, 7d=6, 30d=3)
  const absDays = Math.abs(diffDaysSigned);
  if (absDays <= 3) {
    score += 10;
    reasons.push('Within 3 days');
  } else if (absDays <= 7) {
    score += 6;
    reasons.push('Within 7 days');
  } else {
    score += 3;
    reasons.push('Within 30 days');
  }

  // Rule 6: Location (same city=5, same area additionally=5)
  const cityA = (lostListing.location?.city || '').trim().toLowerCase();
  const cityB = (foundListing.location?.city || '').trim().toLowerCase();
  if (cityA && cityB && cityA === cityB) {
    score += 5;
    reasons.push(`Same city: ${foundListing.location.city}`);
    const areaA = (lostListing.location?.area || '').trim().toLowerCase();
    const areaB = (foundListing.location?.area || '').trim().toLowerCase();
    if (areaA && areaB && areaA === areaB) {
      score += 5;
      reasons.push(`Same area: ${foundListing.location.area}`);
    }
  }

  return { score: Math.min(100, score), reasons };
};

export const getScoreBand = (score) => {
  if (score >= 85) return 'Strong';
  if (score >= 70) return 'Good';
  return 'Possible';
};

export const matchService = {
  /**
   * Evaluate rule-based candidates for an active listing (FR-MAT-01..07).
   */
  async evaluateForListing(listingId) {
    try {
      const listing = await Listing.findById(listingId).lean();
      if (!listing || listing.status !== 'active' || listing.deletedAt) return [];

      const minScore = (await settingsService.get('matchMinScore')) || 55;
      const oppositeType = listing.type === 'lost' ? 'found' : 'lost';
      const minDate = new Date(new Date(listing.eventDate).getTime() - 30 * 86400000);
      const maxDate = new Date(new Date(listing.eventDate).getTime() + 30 * 86400000);

      const candidates = await Listing.find({
        _id: { $ne: listing._id },
        type: oppositeType,
        category: listing.category,
        status: 'active',
        owner: { $ne: listing.owner },
        eventDate: { $gte: minDate, $lte: maxDate },
      })
        .sort({ createdAt: -1 })
        .limit(200)
        .lean();

      const created = [];
      for (const candidate of candidates) {
        const lostL = listing.type === 'lost' ? listing : candidate;
        const foundL = listing.type === 'found' ? listing : candidate;
        const { score, reasons } = computeMatchScore(lostL, foundL);

        if (score >= minScore) {
          const existing = await MatchSuggestion.findOne({
            lostListing: lostL._id,
            foundListing: foundL._id,
          });

          if (!existing) {
            const doc = await MatchSuggestion.create({
              lostListing: lostL._id,
              foundListing: foundL._id,
              score,
              reasons,
              status: 'active',
            });
            created.push(doc);

            // Notify both owners (rate capped at 5 per listing per day per FR-MAT-07)
            await this.notifyMatch(lostL, foundL);
          } else if (existing.status === 'active' && existing.score !== score) {
            existing.score = score;
            existing.reasons = reasons;
            await existing.save();
          }
        }
      }
      return created;
    } catch (err) {
      logger.warn('match_eval_failed', { listingId, message: err.message });
      return [];
    }
  },

  async notifyMatch(lostListing, foundListing) {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const pairs = [
      { recipient: lostListing.owner, listing: lostListing, other: foundListing },
      { recipient: foundListing.owner, listing: foundListing, other: lostListing },
    ];

    for (const { recipient, listing, other } of pairs) {
      const todayCount = await Notification.countDocuments({
        recipient,
        type: 'possible_match',
        'refs.listingId': listing._id,
        createdAt: { $gte: startOfDay },
      });
      if (todayCount < 5) {
        await notificationService.create({
          recipient,
          type: 'possible_match',
          title: 'Possible match found (unconfirmed)',
          body: `A listing ("${other.title}") may relate to "${listing.title}". This is an unconfirmed suggestion.`,
          link: `/my-listings/${listing._id}`,
          refs: { listingId: listing._id },
        });
      }
    }
  },

  async markStaleForListing(listingId) {
    await MatchSuggestion.updateMany(
      { $or: [{ lostListing: listingId }, { foundListing: listingId }], status: 'active' },
      { $set: { status: 'stale' } }
    );
  },

  async getForListing(listingId, userId) {
    const listing = await Listing.findById(listingId);
    if (!listing) throw notFoundError('Listing not found.');
    if (String(listing.owner) !== String(userId)) {
      throw forbidden('Only the listing owner can view match suggestions.');
    }

    const field = listing.type === 'lost' ? 'lostListing' : 'foundListing';
    const otherField = listing.type === 'lost' ? 'foundListing' : 'lostListing';

    const suggestions = await MatchSuggestion.find({
      [field]: listing._id,
      status: 'active',
      dismissedBy: { $ne: userId },
    })
      .sort({ score: -1 })
      .populate({
        path: otherField,
        populate: [
          { path: 'category', select: 'name slug icon' },
          { path: 'owner', select: 'displayName profile.avatarUrl privacy.showDisplayName createdAt' },
        ],
      })
      .lean();

    return suggestions
      .filter((s) => s[otherField] && s[otherField].status === 'active')
      .map((s) => ({
        id: String(s._id),
        score: s.score,
        band: getScoreBand(s.score),
        label: `${getScoreBand(s.score)} match – unconfirmed`,
        reasons: s.reasons,
        otherListing: publicListingSerializer(s[otherField], { viewerId: userId }),
        createdAt: s.createdAt,
      }));
  },

  async dismiss(matchId, userId) {
    const match = await MatchSuggestion.findById(matchId).populate('lostListing foundListing');
    if (!match) throw notFoundError('Match suggestion not found.');
    const isLostOwner = String(match.lostListing?.owner) === String(userId);
    const isFoundOwner = String(match.foundListing?.owner) === String(userId);
    if (!isLostOwner && !isFoundOwner) {
      throw notFoundError('Match suggestion not found.');
    }
    await MatchSuggestion.findByIdAndUpdate(matchId, { $addToSet: { dismissedBy: userId } });
    return { dismissed: true };
  },

  async inviteToClaim(matchId, userId) {
    const match = await MatchSuggestion.findById(matchId).populate('lostListing foundListing');
    if (!match) throw notFoundError('Match suggestion not found.');
    if (String(match.foundListing?.owner) !== String(userId)) {
      throw forbidden('Only the found-listing owner can invite to claim.');
    }
    await notificationService.create({
      recipient: match.lostListing.owner,
      type: 'possible_match',
      title: 'Possible match found (unconfirmed)',
      body: `A finder invited you to review "${match.foundListing.title}" as a possible match for your lost item. This is unconfirmed.`,
      link: `/listings/${match.foundListing.slug}`,
      refs: { listingId: match.foundListing._id },
    });
    return { invited: true };
  },
};
