/**
 * Centralized English microcopy (SRS Sections 5.1 UI-10 & 11.4).
 * Rule: Never use "verified" for a match; always use "unconfirmed".
 */
export const COPY = {
  brand: {
    name: 'Lost & Found',
    tagline: 'Lost something. Found something. Help it find its way home.',
    disclaimer:
      'Lost & Found is a communication aid only. We do not verify user identity or guarantee the return of property.',
  },
  safety: {
    bannerTitle: 'Safe handover & privacy reminder',
    bannerText:
      'Meet in a public, well-lit place and bring a companion where possible. Never share government ID numbers, passwords, or financial details.',
    foundPhotoWarning:
      'Do not upload photos that show serial numbers, ID numbers, or other details you want to keep private.',
    claimWarning:
      'Do not provide government ID numbers, passwords, or financial details.',
    privateCluesExplain:
      'Only you and moderators can see these. Used to verify the real owner.',
    contactShareWarning:
      'Sharing contact details (phone numbers or email addresses) is not recommended. You can arrange a safe public handover right here in private chat.',
  },
  rules: [
    'Meet in a public, well-lit place (such as a campus security desk, library lobby, or busy transit counter).',
    'Bring a companion where possible when handing over or collecting an item.',
    'Never share government ID numbers, passwords, PINs, or financial details.',
    'Never publish full identity documents or sensitive personal records in photos or descriptions.',
    'Report suspicious behaviour, fraud attempts, or abusive messages immediately using the Report button.',
  ],
  matches: {
    panelTitle: 'Possible matches (unconfirmed)',
    unconfirmedNotice:
      'These suggestions are rule-based and unconfirmed. Review the public details carefully before submitting a claim or inviting the owner.',
  },
  errors: {
    sessionExpiredTitle: 'Your session has expired',
    sessionExpiredBody: 'Please log in again to continue.',
    forbiddenTitle: 'You do not have access',
    forbiddenBody: 'This page is not available for your account.',
    notFoundTitle: 'Page not found',
    notFoundBody: 'The page or listing you are looking for may have been moved, closed, or removed.',
  },
  empty: {
    noListings: 'No listings yet',
    noSearchMatches: 'No listings matched your filters. Try removing filters or reporting your item.',
  },
};
