import { publicListingSerializer, serializeOwnerSummary } from './listingSerializer.js';

/**
 * Serialize a claim based on viewer relationship (FR-CLM-03, Section 10.3).
 * Claimants NEVER receive privateCluesSnapshot or listing.privateClues.
 */
export const claimSerializer = (claim, { viewerId, viewerRole = 'member', listMode = false } = {}) => {
  if (!claim) return null;
  const doc = claim.toObject ? claim.toObject() : claim;
  const claimantId = doc.claimant?._id ? String(doc.claimant._id) : String(doc.claimant);
  const finderId = doc.finder?._id ? String(doc.finder._id) : String(doc.finder);
  const isStaff = viewerRole === 'moderator' || viewerRole === 'admin';
  const isFinder = viewerId && String(viewerId) === finderId;
  const isClaimant = viewerId && String(viewerId) === claimantId;

  const listingData =
    typeof doc.listing === 'object' && doc.listing
      ? publicListingSerializer(doc.listing, { viewerId })
      : { id: String(doc.listing) };

  const base = {
    id: String(doc._id),
    direction: doc.direction || 'claim',
    status: doc.status,
    listing: listingData,
    claimant:
      typeof doc.claimant === 'object' ? serializeOwnerSummary(doc.claimant) : { id: claimantId },
    finder:
      typeof doc.finder === 'object' ? serializeOwnerSummary(doc.finder) : { id: finderId },
    handover: doc.handover || {},
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };

  if (listMode) {
    return base;
  }

  const detail = {
    ...base,
    lostListing: doc.lostListing
      ? typeof doc.lostListing === 'object'
        ? publicListingSerializer(doc.lostListing, { viewerId })
        : { id: String(doc.lostListing) }
      : null,
    statement: doc.statement,
    answers: doc.answers || [],
    evidencePhotos: (doc.evidencePhotos || []).map((p) => ({
      url: p.url,
      thumbUrl: p.thumbUrl,
      alt: p.alt || '',
    })),
    rejectionReason: doc.rejectionReason || null,
    decisionNote: doc.decisionNote || '',
    infoRequestMessage: doc.infoRequestMessage || '',
    supplementaryAnswer: doc.supplementaryAnswer || '',
    dispute: doc.dispute || {},
    rejectedAt: doc.rejectedAt || null,
    conversationId: doc.conversation ? String(doc.conversation) : null,
    history: (doc.history || []).map((h) => ({
      actor: h.actor ? String(h.actor._id || h.actor) : null,
      actorName: h.actor?.displayName || (h.actor ? 'Participant' : 'System'),
      action: h.action,
      from: h.from,
      to: h.to,
      note: h.note || '',
      at: h.at,
    })),
  };

  // Finder and staff see private clues side-by-side for comparison; claimant NEVER does!
  if ((isFinder || isStaff) && !isClaimant) {
    detail.privateClues = doc.privateCluesSnapshot?.length
      ? doc.privateCluesSnapshot
      : doc.listing?.privateClues || [];
  }

  return detail;
};
