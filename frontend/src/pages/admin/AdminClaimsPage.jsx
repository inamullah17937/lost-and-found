import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../api/admin';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { CLAIM_STATUS_META } from '../../utils/constants';
import { extractApiError } from '../../utils/formatters';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  Pagination,
  Select,
  Skeleton,
  StatusBadge,
  Textarea,
} from '../../components/ui';

export default function AdminClaimsPage() {
  useDocumentTitle('Disputed Claims Review');
  const toast = useToast();

  const [claims, setClaims] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeClaim, setActiveClaim] = useState(null);
  const [decision, setDecision] = useState('uphold_rejection');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.listDisputedClaims({ status: 'disputed', page, limit: 20 });
      setClaims(res?.data || []);
      setMeta(res?.meta || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleResolve = async () => {
    if (!activeClaim) return;
    setBusy(true);
    try {
      await adminApi.resolveClaim(activeClaim.id, { decision, note: note.trim() });
      toast.success('Disputed claim resolved and recorded in audit log.');
      setActiveClaim(null);
      setNote('');
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Disputed Claims Queue</h1>
        <p className="text-sm text-neutral-600">
          Oldest first · Target first response SLA within 48 hours.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : claims.length === 0 ? (
        <EmptyState title="No disputed claims" description="All disputed claims have been reviewed." />
      ) : (
        <div className="space-y-3">
          {claims.map((c) => (
            <Card key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={c.status} metaMap={CLAIM_STATUS_META} />
                  <Badge tone={c.slaBreached ? 'red' : 'amber'}>
                    {c.slaBreached ? `SLA Breached (${c.disputeAgeHours}h)` : `${c.disputeAgeHours}h in queue`}
                  </Badge>
                </div>
                <p className="mt-1 font-bold text-neutral-900">{c.listing?.title}</p>
                <p className="text-xs text-neutral-600">
                  Claimant: {c.claimant?.displayName} · Finder: {c.finder?.displayName}
                </p>
                {c.dispute?.reason && (
                  <p className="mt-1 text-xs text-neutral-700">
                    <strong>Reason:</strong> {c.dispute.reason}
                  </p>
                )}
              </div>
              <Button size="sm" onClick={() => setActiveClaim(c)}>
                Review Evidence & Decide
              </Button>
            </Card>
          ))}
          <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
        </div>
      )}

      <Modal open={Boolean(activeClaim)} onClose={() => setActiveClaim(null)} title="Resolve Disputed Claim" maxWidth="max-w-2xl">
        {activeClaim && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl bg-neutral-50 p-3 space-y-1">
              <p className="font-bold text-neutral-900">{activeClaim.listing?.title}</p>
              <p className="text-xs text-neutral-600">Dispute reason: {activeClaim.dispute?.reason}</p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-neutral-200 p-3">
                <p className="text-xs font-bold uppercase text-neutral-500">Claimant Statement & Answers</p>
                <p className="mt-1 text-neutral-800">{activeClaim.statement}</p>
                {(activeClaim.answers || []).map((a, i) => (
                  <p key={i} className="mt-1 text-xs text-neutral-700">
                    <strong>{a.prompt}:</strong> {a.answer}
                  </p>
                ))}
              </div>
              <div className="rounded-xl border border-primary-200 bg-primary-50/40 p-3">
                <p className="text-xs font-bold uppercase text-primary-800">Finder Private Clues</p>
                <ul className="mt-1 list-disc pl-4 text-xs text-neutral-800">
                  {(activeClaim.privateClues || []).map((cl, i) => <li key={i}>{cl}</li>)}
                </ul>
              </div>
            </div>

            <Select label="Decision" value={decision} onChange={(e) => setDecision(e.target.value)}>
              <option value="uphold_rejection">Uphold rejection</option>
              <option value="overturn_to_accepted">Overturn to accepted (opens chat)</option>
              <option value="request_more_info">Request more information from claimant</option>
            </Select>

            <Textarea
              label="Decision note (required, min 5 chars)"
              required
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setActiveClaim(null)}>Cancel</Button>
              <Button loading={busy} disabled={note.trim().length < 5} onClick={handleResolve}>
                Submit Decision
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
