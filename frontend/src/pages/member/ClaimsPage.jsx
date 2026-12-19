import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { claimsApi } from '../../api/claims';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { CLAIM_STATUS_META } from '../../utils/constants';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
} from '../../components/ui';

export default function ClaimsPage() {
  useDocumentTitle('Claims & Offers');
  const [roleTab, setRoleTab] = useState('claimant');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await claimsApi.list({ role: roleTab, status: statusFilter, page, limit: 12 });
      setItems(res?.data || []);
      setMeta(res?.meta || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [roleTab, statusFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Claims & Offers</h1>
          <p className="text-sm text-neutral-600">
            Track claims you submitted and review ownership claims on your listings.
          </p>
        </div>
        <div className="w-48">
          <Select
            aria-label="Filter claims by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All statuses</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under review</option>
            <option value="info_requested">Info requested</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
            <option value="disputed">Disputed</option>
            <option value="completed">Completed</option>
            <option value="withdrawn">Withdrawn</option>
          </Select>
        </div>
      </div>

      <Tabs
        active={roleTab}
        onChange={(id) => {
          setRoleTab(id);
          setPage(1);
        }}
        tabs={[
          { id: 'claimant', label: 'My claims' },
          { id: 'finder', label: 'Claims on my listings' },
        ]}
      />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No claims found"
          description={
            roleTab === 'claimant'
              ? 'Claims or offers you submit on public listings will appear here.'
              : 'Ownership claims submitted by other members on your listings will appear here.'
          }
          action={
            <Link to="/found">
              <Button variant="secondary">Browse Found Listings</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((c) => {
            const counterpart = roleTab === 'claimant' ? c.finder : c.claimant;
            return (
              <Card key={c.id} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100 flex items-center justify-center">
                      {c.listing?.thumbUrl ? (
                        <img src={c.listing.thumbUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Package className="h-6 w-6 text-neutral-400" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="blue">{c.direction === 'offer' ? 'Offer' : 'Claim'}</Badge>
                        <StatusBadge status={c.status} metaMap={CLAIM_STATUS_META} />
                      </div>
                      <Link
                        to={`/claims/${c.id}`}
                        className="mt-1 block truncate text-base font-bold text-neutral-900 hover:text-primary-700 hover:underline"
                      >
                        {c.listing?.title || 'Listing'}
                      </Link>
                      <p className="text-xs text-neutral-500">
                        {roleTab === 'claimant' ? 'Owner: ' : 'Claimant: '}
                        {counterpart?.displayName || 'Member'} · Updated {formatRelativeTime(c.updatedAt)}
                      </p>
                    </div>
                  </div>
                  <Link to={`/claims/${c.id}`} className="shrink-0">
                    <Button size="sm" variant="secondary">
                      Open Details
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
          <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
