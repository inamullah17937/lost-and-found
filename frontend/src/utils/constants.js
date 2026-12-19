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

export const COLOR_SWATCHES = {
  black: '#111827',
  white: '#ffffff',
  grey: '#9ca3af',
  silver: '#d1d5db',
  brown: '#78350f',
  beige: '#e7d8c9',
  red: '#dc2626',
  orange: '#ea580c',
  yellow: '#eab308',
  green: '#16a34a',
  blue: '#2563eb',
  navy: '#1e3a8a',
  purple: '#7c3aed',
  pink: '#ec4899',
  gold: '#d97706',
  multicolor: 'linear-gradient(135deg, #ef4444, #eab308, #3b82f6)',
};

export const LISTING_STATUS_META = {
  active: { label: 'Active', tone: 'green' },
  claim_pending: { label: 'Claim pending', tone: 'amber' },
  resolved: { label: 'Resolved', tone: 'blue' },
  closed: { label: 'Closed', tone: 'grey' },
  expired: { label: 'Expired', tone: 'grey' },
  hidden: { label: 'Hidden', tone: 'red' },
  pending_review: { label: 'Pending review', tone: 'amber' },
};

export const CLAIM_STATUS_META = {
  submitted: { label: 'Submitted', tone: 'blue' },
  info_requested: { label: 'Info requested', tone: 'amber' },
  under_review: { label: 'Under review', tone: 'amber' },
  accepted: { label: 'Accepted', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
  disputed: { label: 'Disputed', tone: 'red' },
  withdrawn: { label: 'Withdrawn', tone: 'grey' },
  completed: { label: 'Completed', tone: 'green' },
};

export const CLOSE_REASONS = [
  { value: 'recovered', label: 'Recovered (lost item found by owner)' },
  { value: 'returned', label: 'Returned to owner' },
  { value: 'no_longer_needed', label: 'No longer needed' },
  { value: 'other', label: 'Other' },
];

export const REJECTION_REASONS = [
  { value: 'details_mismatch', label: 'Details do not match' },
  { value: 'insufficient_information', label: 'Insufficient information' },
  { value: 'suspected_fraud', label: 'Suspected fraud' },
  { value: 'other', label: 'Other' },
];

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'scam_or_fraud', label: 'Scam or fraud' },
  { value: 'abusive_or_harassing', label: 'Abusive or harassing' },
  { value: 'inappropriate_content', label: 'Inappropriate content' },
  { value: 'privacy_violation', label: 'Privacy violation (e.g. ID numbers, phone)' },
  { value: 'prohibited_item', label: 'Prohibited item' },
  { value: 'other', label: 'Other' },
];

export const REPORT_STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'in_review', label: 'In review' },
  { value: 'resolved_action_taken', label: 'Resolved (action taken)' },
  { value: 'resolved_no_action', label: 'Resolved (no action)' },
  { value: 'dismissed', label: 'Dismissed' },
];
