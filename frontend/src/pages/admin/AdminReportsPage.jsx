import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../api/admin';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { REPORT_STATUSES } from '../../utils/constants';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';
import {
  Badge,
  Button,
  Drawer,
  ErrorState,
  Input,
  Pagination,
  Select,
  Skeleton,
  Table,
  Textarea,
} from '../../components/ui';

export default function AdminReportsPage() {
  useDocumentTitle('User Reports Queue');
  const toast = useToast();

  const [reports, setReports] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [status, setStatus] = useState('open');
  const [targetType, setTargetType] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detail, setDetail] = useState(null);
  const [internalNote, setInternalNote] = useState('');
  const [actionType, setActionType] = useState('dismiss');
  const [actionNote, setActionNote] = useState('');
  const [durationDays, setDurationDays] = useState('7');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.listReports({ status, targetType, page, limit: 20 });
      setReports(res?.data || []);
      setMeta(res?.meta || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [status, targetType, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openReport = async (row) => {
    try {
      const full = await adminApi.getReport(row.id);
      setDetail(full);
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleAssignAndNote = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      const updated = await adminApi.updateReport(detail.id, {
        assignToMe: true,
        internalNote: internalNote.trim() || undefined,
      });
      setDetail(updated);
      setInternalNote('');
      toast.success('Report updated.');
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExecuteAction = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      const payload = { type: actionType, note: actionNote.trim() };
      if (actionType === 'suspend_user' && durationDays) {
        payload.durationDays = parseInt(durationDays, 10);
      }
      await adminApi.actOnReport(detail.id, payload);
      toast.success('Moderation action applied.');
      setDetail(null);
      setActionNote('');
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'targetType', label: 'Target', render: (r) => <Badge tone="blue">{r.targetType}</Badge> },
    { key: 'reason', label: 'Reason', render: (r) => r.reason?.replace(/_/g, ' ') },
    { key: 'reporter', label: 'Reporter (Staff)', render: (r) => r.reporter?.displayName || '-' },
    { key: 'status', label: 'Status', render: (r) => r.status?.replace(/_/g, ' ') },
    { key: 'createdAt', label: 'Submitted', render: (r) => formatRelativeTime(r.createdAt) },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-neutral-900">User Reports Queue</h1>
        <div className="flex gap-2">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="all">All statuses</option>
            {REPORT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
          <Select value={targetType} onChange={(e) => { setTargetType(e.target.value); setPage(1); }}>
            <option value="">All targets</option>
            <option value="listing">Listing</option>
            <option value="message">Message</option>
            <option value="user">User</option>
            <option value="claim">Claim</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-56 rounded-xl" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <Table columns={columns} rows={reports} onRowClick={openReport} emptyMessage="No reports match the current filter." />
          <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
        </>
      )}

      <Drawer open={Boolean(detail)} onClose={() => setDetail(null)} title="Report Investigation">
        {detail && (
          <div className="space-y-4 text-sm">
            <div>
              <Badge tone="blue">{detail.targetType}</Badge>
              <span className="ml-2 font-semibold">{detail.reason?.replace(/_/g, ' ')}</span>
              <p className="mt-1 text-xs text-neutral-500">
                Reporter (confidential): {detail.reporter?.displayName} ({detail.reporter?.email})
              </p>
              {detail.description && <p className="mt-2 text-neutral-800">{detail.description}</p>}
            </div>

            {detail.snapshot && (
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs">
                <p className="font-bold text-neutral-800">Captured Evidence Snapshot:</p>
                <pre className="mt-1 whitespace-pre-wrap break-all text-neutral-700">
                  {JSON.stringify(detail.snapshot, null, 2)}
                </pre>
              </div>
            )}

            <div className="border-t border-neutral-100 pt-3 space-y-2">
              <p className="text-xs font-bold uppercase text-neutral-500">Internal Staff Notes</p>
              {(detail.internalNotes || []).map((n, i) => (
                <div key={i} className="rounded-lg bg-neutral-100 p-2 text-xs">
                  <strong>{n.author?.displayName || 'Staff'}:</strong> {n.text}
                </div>
              ))}
              <Textarea
                rows={2}
                placeholder="Add internal note (never public)..."
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
              />
              <Button size="sm" variant="secondary" loading={busy} onClick={handleAssignAndNote}>
                Assign to Me / Save Note
              </Button>
            </div>

            <div className="border-t border-neutral-100 pt-3 space-y-3">
              <p className="text-xs font-bold uppercase text-neutral-500">Resolution Action</p>
              <Select label="Action" value={actionType} onChange={(e) => setActionType(e.target.value)}>
                <option value="dismiss">Dismiss report</option>
                <option value="warn">Warn user (notification)</option>
                <option value="hide_content">Hide offending content</option>
                <option value="suspend_user">Suspend user account</option>
                <option value="escalate">Escalate to admin</option>
              </Select>
              {actionType === 'suspend_user' && (
                <Input
                  label="Suspension duration (days, empty for indefinite)"
                  type="number"
                  min={1}
                  max={365}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                />
              )}
              <Textarea
                label="Action note / reason"
                rows={2}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
              />
              <Button className="w-full" variant="danger" loading={busy} onClick={handleExecuteAction}>
                Execute Moderation Action
              </Button>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
