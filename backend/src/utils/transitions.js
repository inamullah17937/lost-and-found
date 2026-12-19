/**
 * Central state transition tables (SRS Section 8.1, 8.2, DR-03).
 */

export const LISTING_TRANSITIONS = {
  pending_review: ['active', 'hidden'],
  active: ['claim_pending', 'closed', 'expired', 'hidden'],
  claim_pending: ['active', 'resolved', 'hidden'],
  resolved: ['active'], // Only moderator reopen with audit entry
  closed: [],
  expired: ['active'], // Renew
  hidden: ['active', 'pending_review', 'claim_pending'],
};

export const CLAIM_TRANSITIONS = {
  submitted: ['under_review', 'info_requested', 'accepted', 'rejected', 'withdrawn'],
  under_review: ['info_requested', 'accepted', 'rejected', 'disputed', 'withdrawn'],
  info_requested: ['under_review', 'accepted', 'rejected', 'withdrawn'],
  accepted: ['completed', 'withdrawn'],
  rejected: ['disputed'],
  disputed: ['accepted', 'rejected', 'info_requested'],
  withdrawn: [],
  completed: [],
};

export const canTransitionListing = (from, to) =>
  Boolean(LISTING_TRANSITIONS[from]?.includes(to));

export const canTransitionClaim = (from, to) =>
  Boolean(CLAIM_TRANSITIONS[from]?.includes(to));
