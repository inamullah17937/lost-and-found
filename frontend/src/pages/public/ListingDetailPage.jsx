import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  MapPin,
  MessageSquare,
  Package,
  ShieldCheck,
  Tag,
  UserCheck,
  X,
} from 'lucide-react';
import { listingsApi } from '../../api/listings';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { COPY } from '../../content/copy';
import { COLOR_SWATCHES, LISTING_STATUS_META } from '../../utils/constants';
import { extractApiError, formatAbsoluteTime, formatDateOnly, formatRelativeTime } from '../../utils/formatters';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  ErrorState,
  Skeleton,
  StatusBadge,
} from '../../components/ui';
import { ClaimModal } from '../../components/listings/ClaimModal';
import { InquiryModal } from '../../components/listings/InquiryModal';
import { ReportModal } from '../../components/listings/ReportModal';
import { MatchCard } from '../../components/listings/MatchCard';

export default function ListingDetailPage() {
  const { slug } = useParams();
  const location = useLocation();
  const { user, isStaff } = useAuth();

  const [listing, setListing] = useState(null);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const [claimOpen, setClaimOpen] = useState(false);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useDocumentTitle(listing?.title || 'Listing Details', listing?.description?.slice(0, 150));

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listingsApi.getBySlug(slug);
      setListing(data);
      if (data.isOwner) {
        const m = await listingsApi.getMatches(data.id).catch(() => []);
        setMatches(m || []);
      }
    } catch (err) {
      setError(extractApiError(err, 'Listing not found or unavailable.'));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (lightboxIdx === null || !listing?.photos?.length) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') setLightboxIdx((i) => (i + 1) % listing.photos.length);
      if (e.key === 'ArrowLeft')
        setLightboxIdx((i) => (i - 1 + listing.photos.length) % listing.photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, listing?.photos?.length]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorState title="Listing unavailable" message={error} onRetry={fetchDetail} />
      </div>
    );
  }

  const isLost = listing.type === 'lost';
  const canClaimOrOffer = ['active', 'claim_pending'].includes(listing.status);
  const loginRedirect = `/login?next=${encodeURIComponent(location.pathname)}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: isLost ? 'Lost' : 'Found', to: isLost ? '/lost' : '/found' },
          { label: listing.title },
        ]}
      />

      {listing.status === 'hidden' && listing.hiddenReason && (
        <div role="alert" className="mb-5 rounded-xl border border-danger-200 bg-danger-50 p-4 text-sm text-danger-800">
          <strong>This listing is currently hidden by moderation:</strong> {listing.hiddenReason}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="overflow-hidden">
            {listing.photos?.length > 0 ? (
              <div>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(0)}
                  className="block h-72 sm:h-96 w-full overflow-hidden bg-neutral-100 cursor-zoom-in"
                >
                  <img
                    src={listing.photos[0].url}
                    alt={listing.photos[0].alt || listing.title}
                    className="h-full w-full object-contain"
                  />
                </button>
                {listing.photos.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto border-t border-neutral-100 bg-neutral-50 p-3">
                    {listing.photos.map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setLightboxIdx(idx)}
                        className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-neutral-200 hover:ring-2 hover:ring-primary-500 cursor-pointer"
                      >
                        <img src={p.thumbUrl || p.url} alt={p.alt || `Photo ${idx + 1}`} className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-56 flex-col items-center justify-center bg-neutral-100 text-neutral-400">
                <Package className="h-12 w-12" aria-hidden="true" />
                <span className="mt-2 text-xs font-medium">No photos attached</span>
              </div>
            )}

            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={isLost ? 'lost' : 'found'}>{isLost ? 'Lost' : 'Found'}</Badge>
                <StatusBadge status={listing.status} metaMap={LISTING_STATUS_META} />
                {listing.category?.name && <Badge tone="blue">{listing.category.name}</Badge>}
              </div>

              <h1 dir="auto" className="mt-3 text-2xl sm:text-3xl font-bold text-neutral-900">
                {listing.title}
              </h1>

              <div className="mt-3 flex flex-wrap gap-4 text-xs sm:text-sm text-neutral-600">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                  {[listing.location?.city, listing.location?.area].filter(Boolean).join(', ')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                  {isLost ? 'Lost on ' : 'Found on '}
                  {formatDateOnly(listing.eventDate)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                  Posted{' '}
                  <time dateTime={listing.createdAt} title={formatAbsoluteTime(listing.createdAt)}>
                    {formatRelativeTime(listing.createdAt)}
                  </time>
                </span>
              </div>

              <div className="mt-6 space-y-4 border-t border-neutral-100 pt-5">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-500">Description</h2>
                  <p dir="auto" className="mt-2 whitespace-pre-wrap text-sm sm:text-base text-neutral-800 leading-relaxed">
                    {listing.description}
                  </p>
                </div>

                {(listing.brand || listing.colors?.length > 0 || listing.distinguishingFeatures) && (
                  <div className="grid grid-cols-1 gap-4 rounded-xl bg-neutral-50 p-4 sm:grid-cols-2">
                    {listing.brand && (
                      <div>
                        <p className="text-xs font-semibold text-neutral-500">Brand / Make</p>
                        <p dir="auto" className="mt-0.5 text-sm font-medium text-neutral-900">
                          {listing.brand}
                        </p>
                      </div>
                    )}
                    {listing.colors?.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-neutral-500">Colours</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {listing.colors.map((c) => (
                            <span
                              key={c}
                              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-2.5 py-0.5 text-xs font-medium capitalize text-neutral-800"
                            >
                              <span
                                className="h-2.5 w-2.5 rounded-full border border-neutral-300"
                                style={{ background: COLOR_SWATCHES[c] || c }}
                              />
                              {c}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {listing.distinguishingFeatures && (
                      <div className="sm:col-span-2">
                        <p className="text-xs font-semibold text-neutral-500">Distinguishing Features</p>
                        <p dir="auto" className="mt-0.5 text-sm text-neutral-800">
                          {listing.distinguishingFeatures}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Owner Possible Matches Panel (11.2.3) */}
          {listing.isOwner && (
            <section aria-label="Possible matches" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-neutral-900">{COPY.matches.panelTitle}</h2>
                <Link to={`/my-listings/${listing.id}`} className="text-sm font-semibold text-primary-700 hover:underline">
                  Manage listing
                </Link>
              </div>
              <p className="text-xs text-neutral-600">{COPY.matches.unconfirmedNotice}</p>
              {matches.length === 0 ? (
                <Card className="p-5 text-sm text-neutral-500">
                  No possible match suggestions yet. We automatically check new reports in the same category.
                </Card>
              ) : (
                <div className="space-y-3">
                  {matches.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      viewerListingType={listing.type}
                      onDismissed={(id) => setMatches((prev) => prev.filter((x) => x.id !== id))}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Sidebar Actions & Safety */}
        <div className="space-y-5">
          <Card className="p-5 space-y-4">
            <h2 className="text-base font-bold text-neutral-900">Actions</h2>

            {!user ? (
              <div className="space-y-3">
                <p className="text-xs text-neutral-600">
                  Sign in to submit a private claim or message the member safely in-app.
                </p>
                <Link to={loginRedirect} className="block">
                  <Button className="w-full">Log in to contact or claim</Button>
                </Link>
              </div>
            ) : listing.isOwner ? (
              <div className="space-y-2.5">
                <Link to={`/my-listings/${listing.id}`} className="block">
                  <Button className="w-full">Manage Listing & Claims</Button>
                </Link>
                <Link to="/claims" className="block">
                  <Button variant="secondary" className="w-full">
                    View Claims Queue
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {canClaimOrOffer && !listing.hasClaimed && (
                  <Button
                    variant={isLost ? 'found' : 'primary'}
                    className="w-full"
                    onClick={() => setClaimOpen(true)}
                  >
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                    {isLost ? 'I found this (Make an offer)' : 'This is mine (Make a claim)'}
                  </Button>
                )}

                {listing.hasClaimed && (
                  <Link to="/claims" className="block">
                    <Button variant="secondary" className="w-full">
                      View Your Active Claim
                    </Button>
                  </Link>
                )}

                {canClaimOrOffer && listing.owner?.allowMessages !== false && (
                  <Button variant="secondary" className="w-full" onClick={() => setInquiryOpen(true)}>
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    Send inquiry
                  </Button>
                )}

                <Button variant="ghost" className="w-full text-danger-600 hover:bg-danger-50" onClick={() => setReportOpen(true)}>
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  Report this listing
                </Button>
              </div>
            )}

            {isStaff && !listing.isOwner && (
              <div className="border-t border-neutral-100 pt-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  Staff Tools
                </p>
                <Link to="/admin/listings" className="block">
                  <Button variant="secondary" size="sm" className="w-full">
                    Moderate in Admin Panel
                  </Button>
                </Link>
              </div>
            )}
          </Card>

          {/* Posted By */}
          <Card className="p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Posted By</h2>
            <div className="mt-3 flex items-center gap-3">
              {listing.owner?.avatarUrl ? (
                <img
                  src={listing.owner.avatarUrl}
                  alt=""
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-100 text-sm font-bold text-primary-700">
                  {listing.owner?.displayName?.charAt(0)?.toUpperCase() || 'A'}
                </div>
              )}
              <div>
                <p className="text-sm font-semibold text-neutral-900">
                  {listing.owner?.displayName || 'Anonymous member'}
                </p>
                {listing.owner?.memberSince && (
                  <p className="text-xs text-neutral-500">Member since {listing.owner.memberSince}</p>
                )}
              </div>
            </div>
            {listing.expiresAt && (
              <p className="mt-3 flex items-center gap-1.5 border-t border-neutral-100 pt-3 text-xs text-neutral-500">
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                Listing active until {formatDateOnly(listing.expiresAt)}
              </p>
            )}
          </Card>

          {/* Safety Panel */}
          <Card className="border-secondary-200 bg-secondary-50 p-5">
            <div className="flex items-center gap-2 text-secondary-700">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-sm font-bold text-neutral-900">Safe Handover Tips</h2>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-neutral-700">
              {COPY.rules.slice(0, 4).map((r, i) => (
                <li key={i}>• {r}</li>
              ))}
            </ul>
            <Link to="/safety" className="mt-3 inline-block text-xs font-semibold text-primary-700 hover:underline">
              Full safety guidance →
            </Link>
          </Card>
        </div>
      </div>

      {/* Lightbox */}
      {lightboxIdx !== null && listing.photos?.[lightboxIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo viewer"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            aria-label="Close photo viewer"
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-6 w-6" />
          </button>
          {listing.photos.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((lightboxIdx - 1 + listing.photos.length) % listing.photos.length);
              }}
              aria-label="Previous photo"
              className="absolute left-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}
          <img
            src={listing.photos[lightboxIdx].url}
            alt={listing.photos[lightboxIdx].alt || listing.title}
            className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          {listing.photos.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((lightboxIdx + 1) % listing.photos.length);
              }}
              aria-label="Next photo"
              className="absolute right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
        </div>
      )}

      <ClaimModal open={claimOpen} onClose={() => setClaimOpen(false)} listing={listing} />
      <InquiryModal open={inquiryOpen} onClose={() => setInquiryOpen(false)} listing={listing} />
      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="listing"
        targetId={listing.id}
        targetLabel={listing.title}
      />
    </div>
  );
}
