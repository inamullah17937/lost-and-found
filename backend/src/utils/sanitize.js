import crypto from 'crypto';

/**
 * Strip HTML tags from plain text inputs (FR-LST-16).
 */
export const stripHtml = (str) => {
  if (typeof str !== 'string') return '';
  return str.replace(/<[^>]*>?/gm, '').trim();
};

/**
 * Escape HTML entities for safe output rendering if needed (FR-LST-16).
 */
export const escapeHtml = (str) => {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

/**
 * Reject objects containing MongoDB operator keys starting with '$' or dotted keys (FR-SRC-10, SEC-06).
 */
export const hasNoSqlOperator = (val) => {
  if (!val || typeof val !== 'object') return false;
  if (Array.isArray(val)) return val.some(hasNoSqlOperator);
  for (const [k, v] of Object.entries(val)) {
    if (k.startsWith('$') || k.includes('.') || k.includes('[$')) return true;
    if (hasNoSqlOperator(v)) return true;
  }
  return false;
};

/**
 * Luhn algorithm check for 13 to 19 digit card-like numbers (FR-CLM-02, SEC-20).
 */
export const isLuhnValid = (digits) => {
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
};

/**
 * Detect sensitive personal/financial strings in claims (FR-CLM-02, SEC-20, TC-CLM-06).
 * Returns reason string if detected, or null if clean.
 */
export const detectSensitiveClaimText = (text) => {
  if (!text || typeof text !== 'string') return null;

  // Check card-like sequences (13-19 digits with optional spaces or dashes)
  const cardCandidates = text.match(/(?:\d[\s-]?){13,19}/g) || [];
  for (const candidate of cardCandidates) {
    const clean = candidate.replace(/[\s-]/g, '');
    if (isLuhnValid(clean)) {
      return 'Do not provide payment card numbers or financial details in your claim.';
    }
  }

  // National ID formats: SSN (xxx-xx-xxxx), CNIC (xxxxx-xxxxxxx-x), Passport/ID explicit markers
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(text) || /\b\d{5}-\d{7}-\d\b/.test(text)) {
    return 'Do not provide government ID numbers in your claim.';
  }

  // Explicit password sharing patterns
  if (/\b(my\s+password\s+is|passcode\s+is|pin\s+is)\s*[:=]?\s*\S+/i.test(text)) {
    return 'Do not share passwords, PINs, or passcodes in your claim.';
  }

  return null;
};

/**
 * Detect phone numbers or email addresses in chat messages (FR-MSG-08 soft warning).
 */
export const detectContactInfo = (text) => {
  if (!text || typeof text !== 'string') return false;
  const hasEmail = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text);
  const hasPhone = /(?:\+?\d[\s().-]?){7,15}\d/.test(text);
  return hasEmail || hasPhone;
};

/**
 * Basic auto-moderation spam/link filter (FR-LST-05).
 */
export const shouldFlagAutoModeration = ({ title = '', description = '' }) => {
  const combined = `${title} ${description}`;
  const hasExternalUrl = /(https?:\/\/|www\.)\S+/i.test(combined);
  const spamKeywords = /\b(crypto|whatsapp\s*me|telegram\s*me|wire\s*transfer|western\s*union|cashapp|bitcoin)\b/i.test(
    combined
  );
  return hasExternalUrl || spamKeywords;
};

/**
 * Escape special regular expression characters for safe MongoDB $regex filters.
 */
export const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Generate a URL-friendly unique slug from title + 6 random hex chars.
 */
export const makeListingSlug = (title) => {
  const base = String(title || 'listing')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60) || 'listing';
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base}-${suffix}`;
};
