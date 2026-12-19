export const ROLES = ['member', 'moderator', 'admin'];
export const USER_STATUSES = ['active', 'suspended', 'deactivated'];

export const LISTING_TYPES = ['lost', 'found'];
export const LISTING_STATUSES = [
  'pending_review',
  'active',
  'claim_pending',
  'resolved',
  'closed',
  'expired',
  'hidden',
];
export const CLOSE_REASONS = ['recovered', 'returned', 'no_longer_needed', 'other'];

export const CONTROLLED_COLORS = [
  'black',
  'white',
  'grey',
  'silver',
  'brown',
  'beige',
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'navy',
  'purple',
  'pink',
  'gold',
  'multicolor',
];

export const CLAIM_DIRECTIONS = ['claim', 'offer'];
export const CLAIM_STATUSES = [
  'submitted',
  'info_requested',
  'under_review',
  'accepted',
  'rejected',
  'disputed',
  'withdrawn',
  'completed',
];
export const REJECTION_REASONS = [
  'details_mismatch',
  'insufficient_information',
  'suspected_fraud',
  'other',
];

export const REPORT_TARGET_TYPES = ['listing', 'user', 'message', 'claim'];
export const REPORT_REASONS = [
  'spam',
  'scam_or_fraud',
  'abusive_or_harassing',
  'inappropriate_content',
  'privacy_violation',
  'prohibited_item',
  'other',
];
export const REPORT_STATUSES = [
  'open',
  'in_review',
  'resolved_action_taken',
  'resolved_no_action',
  'dismissed',
];

export const NOTIFICATION_TYPES = [
  'claim_received',
  'claim_info_requested',
  'claim_updated',
  'claim_accepted',
  'claim_rejected',
  'claim_disputed',
  'claim_resolved',
  'handover_reminder',
  'inquiry_received',
  'message_received',
  'possible_match',
  'listing_status',
  'report_outcome',
  'account_notice',
];

export const TERMS_VERSION = '1.0';

export const DEFAULT_SETTINGS = {
  listingExpiryDays: 90,
  maxRenewals: 3,
  reminderDays: 7,
  matchMinScore: 55,
};

export const SEED_CATEGORIES = [
  { name: 'Electronics', slug: 'electronics', icon: 'laptop', order: 1, isActive: true },
  { name: 'Bags', slug: 'bags', icon: 'briefcase', order: 2, isActive: true },
  { name: 'Keys', slug: 'keys', icon: 'key', order: 3, isActive: true },
  { name: 'Documents', slug: 'documents', icon: 'file-text', order: 4, isActive: true },
  { name: 'Clothing', slug: 'clothing', icon: 'shirt', order: 5, isActive: true },
  { name: 'Jewellery', slug: 'jewellery', icon: 'gem', order: 6, isActive: true },
  { name: 'Books', slug: 'books', icon: 'book-open', order: 7, isActive: true },
  { name: 'Accessories', slug: 'accessories', icon: 'watch', order: 8, isActive: true },
  { name: 'Wallets and Cards', slug: 'wallets-and-cards', icon: 'wallet', order: 9, isActive: true },
  { name: 'Pets Items', slug: 'pets-items', icon: 'paw-print', order: 10, isActive: true },
  { name: 'Other', slug: 'other', icon: 'package', order: 11, isActive: true },
];
