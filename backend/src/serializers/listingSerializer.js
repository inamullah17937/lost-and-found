const formatMemberSince = (date) => {
  if (!date) return '';
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

const formatDateOnly = (date) => {
  if (!date) return null;
  return new Date(date).toISOString().slice(0, 10);
};

export const serializeOwnerSummary = (owner) => {
  if (!owner) {
    return { displayName: 'Anonymous member', avatarUrl: '', memberSince: '' };
  }
  const showName = owner.privacy?.showDisplayName !== false;
  return {
    id: String(owner._id || owner.id),
    displayName: showName ? owner.displayName : 'Anonymous member',
    avatarUrl: owner.profile?.avatarUrl || '',
    memberSince: formatMemberSince(owner.createdAt),
    allowMessages: owner.privacy?.allowMessages !== false,
  };
};

const serializeCategory = (cat) => {
  if (!cat) return null;
  if (typeof cat === 'object' && cat.name) {
    return { id: String(cat._id), name: cat.name, slug: cat.slug, icon: cat.icon };
  }
  return { id: String(cat) };
};

const serializePublicPhotos = (photos = []) =>
  photos.map((p) => ({
    url: p.url,
    thumbUrl: p.thumbUrl,
    alt: p.alt || '',
  }));

/**
 * Mandatory public serializer (SRS Section 10.3).
 * Explicitly allow-lists fields so privateClues, exactLocationNote,
 * owner email/phone, and moderation notes can NEVER leak.
 */
export const publicListingSerializer = (listing, { viewerId = null, hasClaimed = false, isSearch = false } = {}) => {
  if (!listing) return null;
  const doc = listing.toObject ? listing.toObject() : listing;
  const ownerId = doc.owner?._id ? String(doc.owner._id) : String(doc.owner);
  const isOwner = Boolean(viewerId && String(viewerId) === ownerId);

  // FR-SRC-03: resolved listings in public search show minimal data
  if (isSearch && doc.status === 'resolved') {
    return {
      id: String(doc._id),
      slug: doc.slug,
      type: doc.type,
      title: doc.title,
      category: serializeCategory(doc.category),
      location: { city: doc.location?.city || '', area: doc.location?.area || '' },
      thumbUrl: doc.photos?.[0]?.thumbUrl || null,
      status: doc.status,
      resolvedAt: doc.resolvedAt || null,
      createdAt: doc.createdAt,
    };
  }

  const base = {
    id: String(doc._id),
    slug: doc.slug,
    type: doc.type,
    title: doc.title,
    category: serializeCategory(doc.category),
    colors: doc.colors || [],
    eventDate: formatDateOnly(doc.eventDate),
    location: {
      city: doc.location?.city || '',
      area: doc.location?.area || '',
    },
    thumbUrl: doc.photos?.[0]?.thumbUrl || null,
    status: doc.status,
    owner: serializeOwnerSummary(typeof doc.owner === 'object' ? doc.owner : null),
    createdAt: doc.createdAt,
  };

  if (isSearch) {
    base.excerpt =
      doc.description && doc.description.length > 140
        ? `${doc.description.slice(0, 140)}…`
        : doc.description || '';
    return base;
  }

  return {
    ...base,
    description: doc.description,
    brand: doc.brand || '',
    distinguishingFeatures: doc.distinguishingFeatures || '',
    photos: serializePublicPhotos(doc.photos),
    expiresAt: doc.expiresAt,
    resolvedAt: doc.resolvedAt || null,
    updatedAt: doc.updatedAt,
    ...(viewerId ? { isOwner, hasClaimed } : {}),
  };
};

/**
 * Owner/staff serializer (SRS Section 10.3).
 */
export const ownerListingSerializer = (listing, { includeModeration = false } = {}) => {
  if (!listing) return null;
  const doc = listing.toObject ? listing.toObject() : listing;
  const pub = publicListingSerializer(doc, { viewerId: doc.owner?._id || doc.owner });
  return {
    ...pub,
    privateClues: doc.privateClues || [],
    exactLocationNote: doc.exactLocationNote || '',
    photos: (doc.photos || []).map((p) => ({
      url: p.url,
      thumbUrl: p.thumbUrl,
      alt: p.alt || '',
      storageKey: p.storageKey,
    })),
    viewCount: doc.viewCount || 0,
    renewCount: doc.renewCount || 0,
    isArchived: Boolean(doc.isArchived),
    closeReason: doc.closeReason || null,
    closedAt: doc.closedAt || null,
    hiddenReason: doc.status === 'hidden' ? doc.moderation?.hiddenReason || '' : undefined,
    ...(includeModeration
      ? {
          moderation: doc.moderation || {},
          deletedAt: doc.deletedAt || null,
        }
      : {}),
  };
};
