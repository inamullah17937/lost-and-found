import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../api/admin';
import { utilityApi } from '../../api/utility';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { LISTING_STATUS_META } from '../../utils/constants';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';
import {
  Badge,
  Button,
  Drawer,
  ErrorState,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
  StatusBadge,
  Table,
  Textarea,
} from '../../components/ui';

export default function AdminListingsPage() {
  useDocumentTitle('Listing Moderation');
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [filters, setFilters] = useState({ type: '', status: '', category: '', flagged: '', q: '', includeDeleted: 'false', page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selected, setSelected] = useState(null);
  const [hideModal, setHideModal] = useState(null);
  const [hideReason, setHideReason] = useState('');
  const [editModal, setEditModal] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', description: '', reason: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    utilityApi.getCategories().then(setCategories).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page: filters.page, limit: 20 };
      Object.entries(filters).forEach(([k, v]) => {
        if (v && k !== 'page') params[k] = v;
      });
      const res = await adminApi.listListings(params);
      setItems(res?.data || []);
      setMeta(res?.meta || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (fn, msg) => {
    setBusy(true);
    try {
      await fn();
      toast.success(msg);
      setSelected(null);
      setHideModal(null);
      setEditModal(null);
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Listing',
      render: (r) => (
        <div>
          <div className="flex items-center gap-1.5">
            <Badge tone={r.type === 'lost' ? 'lost' : 'found'}>{r.type}</Badge>
            {r.moderation?.flagged && <Badge tone="red">Flagged</Badge>}
            {r.deletedAt && <Badge tone="grey">Deleted</Badge>}
          </div>
          <p className="mt-1 font-semibold text-neutral-900">{r.title}</p>
        </div>
      ),
    },
    { key: 'category', label: 'Category', render: (r) => r.category?.name || '-' },
    { key: 'owner', label: 'Owner', render: (r) => `${r.owner?.displayName || ''} (${r.ownerEmail || ''})` },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} metaMap={LISTING_STATUS_META} /> },
    { key: 'createdAt', label: 'Created', render: (r) => formatRelativeTime(r.createdAt) },
  ];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-neutral-900">Listing Moderation</h1>

      <div className="grid grid-cols-2 gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-5">
        <Input
          placeholder="Search keyword..."
          value={filters.q}
          onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
        />
        <Select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value, page: 1 })}>
          <option value="">All types</option>
          <option value="lost">Lost</option>
          <option value="found">Found</option>
        </Select>
        <Select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}>
          <option value="">All statuses</option>
          <option value="pending_review">Pending review</option>
          <option value="active">Active</option>
          <option value="claim_pending">Claim pending</option>
          <option value="hidden">Hidden</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
          <option value="expired">Expired</option>
        </Select>
        <Select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Select value={filters.includeDeleted} onChange={(e) => setFilters({ ...filters, includeDeleted: e.target.value, page: 1 })}>
          <option value="false">Exclude deleted</option>
          <option value="true">Include soft-deleted</option>
        </Select>
      </div>

      {loading ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <Table columns={columns} rows={items} onRowClick={(row) => setSelected(row)} />
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            onPageChange={(p) => setFilters({ ...filters, page: p })}
          />
        </>
      )}

      <Drawer open={Boolean(selected)} onClose={() => setSelected(null)} title="Inspect Listing">
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge tone={selected.type === 'lost' ? 'lost' : 'found'}>{selected.type}</Badge>
              <StatusBadge status={selected.status} metaMap={LISTING_STATUS_META} />
            </div>
            <h3 className="text-lg font-bold text-neutral-900">{selected.title}</h3>
            <p className="text-xs text-neutral-500">
              Owner: {selected.owner?.displayName} ({selected.ownerEmail})
            </p>
            <p className="whitespace-pre-wrap text-neutral-700">{selected.description}</p>
            {selected.privateClues?.length > 0 && (
              <div className="rounded-lg bg-neutral-100 p-3 text-xs">
                <p className="font-semibold text-neutral-800">Private Clues (Staff Audited):</p>
                <ul className="mt-1 list-disc pl-4">
                  {selected.privateClues.map((c, i) => <li key={i}>{c}</li>)}
                </ul>
              </div>
            )}
            <div className="flex flex-wrap gap-2 border-t border-neutral-100 pt-4">
              {selected.status === 'pending_review' && (
                <Button
                  size="sm"
                  variant="found"
                  loading={busy}
                  onClick={() => handleAction(() => adminApi.approveListing(selected.id), 'Listing approved.')}
                >
                  Approve
                </Button>
              )}
              {selected.status !== 'hidden' ? (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    setHideReason('');
                    setHideModal(selected);
                  }}
                >
                  Hide Listing
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busy}
                  onClick={() => handleAction(() => adminApi.unhideListing(selected.id, 'Unhidden by staff'), 'Listing unhidden.')}
                >
                  Unhide
                </Button>
              )}
              {selected.deletedAt && (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busy}
                  onClick={() => handleAction(() => adminApi.restoreListing(selected.id, 'Restored by staff'), 'Listing restored.')}
                >
                  Restore Deleted
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditForm({ title: selected.title, description: selected.description, reason: '' });
                  setEditModal(selected);
                }}
              >
                Edit Content
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      <Modal open={Boolean(hideModal)} onClose={() => setHideModal(null)} title="Hide Listing">
        <div className="space-y-4">
          <Textarea
            label="Mandatory reason (owner will be notified)"
            required
            rows={3}
            value={hideReason}
            onChange={(e) => setHideReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setHideModal(null)}>Cancel</Button>
            <Button
              variant="danger"
              loading={busy}
              disabled={!hideReason.trim()}
              onClick={() => handleAction(() => adminApi.hideListing(hideModal.id, hideReason.trim()), 'Listing hidden.')}
            >
              Confirm Hide
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(editModal)} onClose={() => setEditModal(null)} title="Moderation Content Edit">
        <div className="space-y-4">
          <Input label="Title" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
          <Textarea label="Description" rows={4} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
          <Input label="Audit reason" value={editForm.reason} onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })} placeholder="Removed inappropriate text" />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditModal(null)}>Cancel</Button>
            <Button
              loading={busy}
              onClick={() => handleAction(() => adminApi.editListing(editModal.id, editForm), 'Listing content edited.')}
            >
              Save Edit
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
