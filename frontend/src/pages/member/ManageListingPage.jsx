import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { listingsApi } from '../../api/listings';
import { claimsApi } from '../../api/claims';
import { utilityApi } from '../../api/utility';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { COPY } from '../../content/copy';
import { CLAIM_STATUS_META, COLOR_SWATCHES, CONTROLLED_COLORS, LISTING_STATUS_META } from '../../utils/constants';
import { extractApiError, formatDateOnly, formatRelativeTime } from '../../utils/formatters';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  ErrorState,
  FileDropzone,
  Input,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
  Textarea,
} from '../../components/ui';
import { MatchCard } from '../../components/listings/MatchCard';

export default function ManageListingPage() {
  const { id } = useParams();
  const toast = useToast();

  const [listing, setListing] = useState(null);
  const [categories, setCategories] = useState([]);
  const [matches, setMatches] = useState([]);
  const [claims, setClaims] = useState([]);
  const [tab, setTab] = useState('details');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Edit form state
  const [form, setForm] = useState({
    title: '',
    category: '',
    description: '',
    brand: '',
    colors: [],
    distinguishingFeatures: '',
    eventDate: '',
    city: '',
    area: '',
    exactLocationNote: '',
    privateClues: [],
  });
  const [removedKeys, setRemovedKeys] = useState([]);
  const [newPhotos, setNewPhotos] = useState([]);
  const [saving, setSaving] = useState(false);

  useDocumentTitle(listing ? `Manage: ${listing.title}` : 'Manage Listing');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [priv, cats, matchRes, claimRes] = await Promise.all([
        listingsApi.getPrivate(id),
        utilityApi.getCategories(),
        listingsApi.getMatches(id).catch(() => []),
        claimsApi.list({ role: 'finder', limit: 30 }).catch(() => ({ data: [] })),
      ]);
      setListing(priv);
      setCategories(cats || []);
      setMatches(matchRes || []);
      setClaims((claimRes?.data || []).filter((c) => c.listing?.id === priv.id));
      setForm({
        title: priv.title || '',
        category: priv.category?.id || '',
        description: priv.description || '',
        brand: priv.brand || '',
        colors: priv.colors || [],
        distinguishingFeatures: priv.distinguishingFeatures || '',
        eventDate: priv.eventDate || '',
        city: priv.location?.city || '',
        area: priv.location?.area || '',
        exactLocationNote: priv.exactLocationNote || '',
        privateClues: priv.privateClues?.length ? priv.privateClues : priv.type === 'found' ? [''] : [],
      });
      setRemovedKeys([]);
      setNewPhotos([]);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const canEdit = listing && ['active', 'pending_review', 'claim_pending'].includes(listing.status);

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    const cleanedClues = form.privateClues.map((c) => c.trim()).filter(Boolean);
    if (listing.type === 'found' && cleanedClues.length < 1) {
      toast.error('Found listings must keep at least one private verification clue.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title,
        category: form.category,
        description: form.description,
        brand: form.brand,
        colors: form.colors,
        distinguishingFeatures: form.distinguishingFeatures,
        eventDate: form.eventDate,
        location: { city: form.city, area: form.area },
        exactLocationNote: form.exactLocationNote,
        privateClues: cleanedClues,
        removePhotoKeys: removedKeys,
        photoAlts: newPhotos.map((p) => p.alt || ''),
      };
      await listingsApi.update(
        listing.id,
        payload,
        newPhotos.map((p) => p.file)
      );
      toast.success('Listing updated.');
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (error || !listing) {
    return <ErrorState message={error} onRetry={load} />;
  }

  const remainingExistingPhotos = (listing.photos || []).filter((p) => !removedKeys.includes(p.storageKey));

  return (
    <div className="space-y-5">
      <Breadcrumb
        items={[
          { label: 'My Listings', to: '/my-listings' },
          { label: listing.title },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={listing.type === 'lost' ? 'lost' : 'found'}>{listing.type.toUpperCase()}</Badge>
            <StatusBadge status={listing.status} metaMap={LISTING_STATUS_META} />
          </div>
          <h1 className="mt-1 text-2xl font-bold text-neutral-900">{listing.title}</h1>
        </div>
        <Link to={`/listings/${listing.slug}`}>
          <Button variant="secondary" size="sm">
            Public View <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </Link>
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'details', label: 'Details & Photos' },
          { id: 'matches', label: 'Possible Matches', count: matches.length },
          { id: 'claims', label: 'Claims / Offers', count: claims.length },
          { id: 'activity', label: 'Activity & Expiry' },
        ]}
      />

      {tab === 'details' && (
        <Card className="p-5 sm:p-6">
          {!canEdit && (
            <div className="mb-4 rounded-xl border border-warning-200 bg-warning-50 p-3 text-xs text-warning-700">
              Listings in <strong>{listing.status}</strong> status cannot be edited.
            </div>
          )}

          <form onSubmit={handleSaveDetails} className="space-y-4">
            <Input
              label="Title"
              required
              disabled={!canEdit}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Category"
                required
                disabled={!canEdit}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c.id || c._id} value={c.id || c._id}>{c.name}</option>
                ))}
              </Select>
              <Input
                label="Event date"
                type="date"
                required
                disabled={!canEdit}
                value={form.eventDate}
                onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
              />
            </div>

            <Textarea
              label="Description"
              required
              rows={4}
              disabled={!canEdit}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Brand"
                disabled={!canEdit}
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
              />
              <Input
                label="Distinguishing features"
                disabled={!canEdit}
                value={form.distinguishingFeatures}
                onChange={(e) => setForm({ ...form, distinguishingFeatures: e.target.value })}
              />
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-medium text-neutral-700">Colours (up to 3)</span>
              <div className="flex flex-wrap gap-1.5">
                {CONTROLLED_COLORS.map((c) => {
                  const active = form.colors.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => {
                        const next = active
                          ? form.colors.filter((x) => x !== c)
                          : form.colors.length < 3
                          ? [...form.colors, c]
                          : form.colors;
                        setForm({ ...form, colors: next });
                      }}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs capitalize ${
                        active ? 'border-primary-600 bg-primary-50 text-primary-800' : 'border-neutral-200 bg-white text-neutral-700'
                      }`}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ background: COLOR_SWATCHES[c] || c }} />
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="City" required disabled={!canEdit} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              <Input label="Area" disabled={!canEdit} value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
            </div>

            <div className="rounded-xl border border-primary-200 bg-primary-50/40 p-4 space-y-3">
              <p className="text-sm font-bold text-neutral-900">Private Verification Clues</p>
              <p className="text-xs text-neutral-600">{COPY.safety.privateCluesExplain}</p>
              {form.privateClues.map((clue, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    disabled={!canEdit}
                    value={clue}
                    onChange={(e) => {
                      const next = [...form.privateClues];
                      next[i] = e.target.value;
                      setForm({ ...form, privateClues: next });
                    }}
                  />
                  {canEdit && (listing.type !== 'found' || form.privateClues.length > 1) && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, privateClues: form.privateClues.filter((_, idx) => idx !== i) })
                      }
                      aria-label="Remove clue"
                      className="rounded p-2 text-danger-600 hover:bg-danger-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              {canEdit && form.privateClues.length < 5 && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setForm({ ...form, privateClues: [...form.privateClues, ''] })}
                >
                  <Plus className="h-3.5 w-3.5" /> Add clue
                </Button>
              )}
            </div>

            <Textarea
              label="Private exact location note"
              rows={2}
              disabled={!canEdit}
              value={form.exactLocationNote}
              onChange={(e) => setForm({ ...form, exactLocationNote: e.target.value })}
            />

            {/* Existing photos */}
            {remainingExistingPhotos.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium text-neutral-700">Current Photos</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {remainingExistingPhotos.map((p) => (
                    <div key={p.storageKey} className="relative overflow-hidden rounded-lg border border-neutral-200">
                      <img src={p.thumbUrl || p.url} alt={p.alt || ''} className="h-24 w-full object-cover" />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setRemovedKeys([...removedKeys, p.storageKey])}
                          aria-label="Remove existing photo"
                          className="absolute top-1.5 right-1.5 rounded bg-white/90 p-1 text-danger-600 shadow"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {canEdit && remainingExistingPhotos.length < 5 && (
              <FileDropzone
                label="Add more photos"
                maxFiles={5 - remainingExistingPhotos.length}
                items={newPhotos}
                onChange={setNewPhotos}
              />
            )}

            {canEdit && (
              <div className="flex justify-end">
                <Button type="submit" loading={saving}>Save Changes</Button>
              </div>
            )}
          </form>
        </Card>
      )}

      {tab === 'matches' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-primary-200 bg-primary-50 p-3.5 text-xs text-primary-800">
            <strong>{COPY.matches.panelTitle}:</strong> {COPY.matches.unconfirmedNotice}
          </div>
          {matches.length === 0 ? (
            <Card className="p-6 text-sm text-neutral-500">No active possible matches found yet.</Card>
          ) : (
            matches.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                viewerListingType={listing.type}
                onDismissed={(mid) => setMatches((prev) => prev.filter((x) => x.id !== mid))}
              />
            ))
          )}
        </div>
      )}

      {tab === 'claims' && (
        <div className="space-y-3">
          {claims.length === 0 ? (
            <Card className="p-6 text-sm text-neutral-500">No claims or offers received on this listing yet.</Card>
          ) : (
            claims.map((c) => (
              <Card key={c.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-neutral-900">
                    From {c.claimant?.displayName || 'Member'} ({c.direction})
                  </p>
                  <p className="text-xs text-neutral-500">Updated {formatRelativeTime(c.updatedAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={c.status} metaMap={CLAIM_STATUS_META} />
                  <Link to={`/claims/${c.id}`}>
                    <Button size="sm">Review</Button>
                  </Link>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'activity' && (
        <Card className="p-5 space-y-2 text-sm text-neutral-700">
          <p><strong>Status:</strong> {listing.status}</p>
          <p><strong>Views:</strong> {listing.viewCount || 0}</p>
          <p><strong>Renewals used:</strong> {listing.renewCount || 0} / 3</p>
          <p><strong>Expires on:</strong> {formatDateOnly(listing.expiresAt)}</p>
          {listing.closeReason && <p><strong>Close reason:</strong> {listing.closeReason}</p>}
          {listing.hiddenReason && <p className="text-danger-700"><strong>Moderation hide reason:</strong> {listing.hiddenReason}</p>}
        </Card>
      )}
    </div>
  );
}
