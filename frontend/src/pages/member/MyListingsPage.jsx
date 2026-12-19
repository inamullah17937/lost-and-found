import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArchiveRestore, Eye, Pencil, PlusCircle, RefreshCw, Trash2, XCircle } from 'lucide-react';
import { usersApi } from '../../api/users';
import { listingsApi } from '../../api/listings';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { CLOSE_REASONS, LISTING_STATUS_META } from '../../utils/constants';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Modal,
  Pagination,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
} from '../../components/ui';

export default function MyListingsPage() {
  useDocumentTitle('My Listings');
  const toast = useToast();

  const [statusTab, setStatusTab] = useState('all');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({});
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [closeTarget, setCloseTarget] = useState(null);
  const [closeReason, setCloseReason] = useState('recovered');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await usersApi.getMyListings({ status: statusTab, page, limit: 12 });
      setItems(res?.data?.items || []);
      setCounts(res?.data?.counts || {});
      setMeta(res?.meta || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [statusTab, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCloseConfirm = async (e) => {
    e.preventDefault();
    if (!closeTarget) return;
    setActionBusy(true);
    try {
      await listingsApi.close(closeTarget.id, closeReason);
      toast.success('Listing closed.');
      setCloseTarget(null);
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleRenew = async (id) => {
    try {
      await listingsApi.renew(id);
      toast.success('Listing renewed for another cycle.');
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleArchiveToggle = async (item) => {
    try {
      if (item.isArchived) {
        await listingsApi.unarchive(item.id);
        toast.info('Listing unarchived.');
      } else {
        await listingsApi.archive(item.id);
        toast.info('Listing archived.');
      }
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setActionBusy(true);
    try {
      await listingsApi.remove(deleteTarget.id);
      toast.success('Listing removed.');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setActionBusy(false);
    }
  };

  const tabs = [
    { id: 'all', label: 'All' },
    { id: 'active', label: 'Active', count: counts.active || 0 },
    { id: 'pending_review', label: 'Pending', count: counts.pending_review || 0 },
    { id: 'claim_pending', label: 'Claim pending', count: counts.claim_pending || 0 },
    { id: 'resolved', label: 'Resolved', count: counts.resolved || 0 },
    { id: 'closed', label: 'Closed', count: counts.closed || 0 },
    { id: 'expired', label: 'Expired', count: counts.expired || 0 },
    { id: 'archived', label: 'Archived', count: counts.archived || 0 },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-neutral-900">My Listings</h1>
        <div className="flex gap-2">
          <Link to="/report/lost">
            <Button variant="lost" size="sm">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Report Lost
            </Button>
          </Link>
          <Link to="/report/found">
            <Button variant="found" size="sm">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Report Found
            </Button>
          </Link>
        </div>
      </div>

      <Tabs
        tabs={tabs}
        active={statusTab}
        onChange={(id) => {
          setStatusTab(id);
          setPage(1);
        }}
      />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No listings in this view"
          description="Create a lost or found report to get started."
          action={<Link to="/report/lost"><Button>Report an item</Button></Link>}
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} className="p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3 min-w-0">
                  {item.thumbUrl && (
                    <img
                      src={item.thumbUrl}
                      alt=""
                      className="h-16 w-16 shrink-0 rounded-lg object-cover border border-neutral-200"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={item.type === 'lost' ? 'lost' : 'found'}>
                        {item.type.toUpperCase()}
                      </Badge>
                      <StatusBadge status={item.status} metaMap={LISTING_STATUS_META} />
                      {item.isArchived && <Badge tone="grey">Archived</Badge>}
                    </div>
                    <Link
                      to={`/my-listings/${item.id}`}
                      className="mt-1 block truncate text-base font-bold text-neutral-900 hover:text-primary-700 hover:underline"
                    >
                      {item.title}
                    </Link>
                    <p className="text-xs text-neutral-500">
                      {item.category?.name} · {[item.location?.city, item.location?.area].filter(Boolean).join(', ')} ·{' '}
                      {formatRelativeTime(item.createdAt)} · {item.viewCount || 0} views
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Link to={`/listings/${item.slug}`}>
                    <Button size="sm" variant="ghost" title="Public view">
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Link>
                  <Link to={`/my-listings/${item.id}`}>
                    <Button size="sm" variant="secondary">
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Manage
                    </Button>
                  </Link>
                  {['active', 'expired'].includes(item.status) && (
                    <Button size="sm" variant="secondary" onClick={() => handleRenew(item.id)} title="Renew listing">
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  )}
                  {item.status === 'active' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setCloseReason(item.type === 'lost' ? 'recovered' : 'returned');
                        setCloseTarget(item);
                      }}
                      title="Close listing"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  )}
                  {['closed', 'expired', 'resolved'].includes(item.status) && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleArchiveToggle(item)}
                      title={item.isArchived ? 'Unarchive' : 'Archive'}
                    >
                      {item.isArchived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-danger-600 hover:bg-danger-50"
                    onClick={() => setDeleteTarget(item)}
                    title="Delete listing"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
          <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
        </div>
      )}

      {/* Close Modal */}
      <Modal open={Boolean(closeTarget)} onClose={() => setCloseTarget(null)} title="Close Listing">
        <form onSubmit={handleCloseConfirm} className="space-y-4">
          <p className="text-sm text-neutral-600">
            Closing <strong>{closeTarget?.title}</strong> removes it from public search. Note: for found
            items with an accepted claim, closing does not replace dual handover resolution.
          </p>
          <Select label="Reason for closing" value={closeReason} onChange={(e) => setCloseReason(e.target.value)}>
            {CLOSE_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCloseTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={actionBusy}>Close Listing</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete listing?"
        message={`"${deleteTarget?.title}" will be removed from all public and member lists. Existing claim and message records are retained for audit.`}
        confirmLabel="Delete listing"
        loading={actionBusy}
      />
    </div>
  );
}
