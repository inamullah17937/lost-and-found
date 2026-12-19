import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../api/admin';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { extractApiError, formatAbsoluteTime } from '../../utils/formatters';
import { Badge, Drawer, ErrorState, Input, Pagination, Select, Skeleton, Table } from '../../components/ui';

export default function AdminAuditPage() {
  useDocumentTitle('Audit Log');
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [filters, setFilters] = useState({ action: '', targetType: '', page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page: filters.page, limit: 25 };
      if (filters.action) params.action = filters.action;
      if (filters.targetType) params.targetType = filters.targetType;
      const res = await adminApi.listAuditLogs(params);
      setLogs(res?.data || []);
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

  const columns = [
    { key: 'createdAt', label: 'Timestamp', render: (r) => <span className="text-xs">{formatAbsoluteTime(r.createdAt)}</span> },
    { key: 'actor', label: 'Actor', render: (r) => `${r.actor?.displayName || 'Staff'} (${r.actorRole})` },
    { key: 'action', label: 'Action', render: (r) => <Badge tone="blue">{r.action}</Badge> },
    { key: 'targetType', label: 'Target' },
    { key: 'summary', label: 'Summary' },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Immutable Audit Log</h1>
        <p className="text-sm text-neutral-600">Append-only record of moderation and administrative actions.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-2">
        <Input
          placeholder="Filter by action (e.g. listing_hide, user_suspend)..."
          value={filters.action}
          onChange={(e) => setFilters({ ...filters, action: e.target.value, page: 1 })}
        />
        <Select value={filters.targetType} onChange={(e) => setFilters({ ...filters, targetType: e.target.value, page: 1 })}>
          <option value="">All target types</option>
          <option value="listing">Listing</option>
          <option value="claim">Claim</option>
          <option value="report">Report</option>
          <option value="user">User</option>
          <option value="category">Category</option>
          <option value="setting">Setting</option>
        </Select>
      </div>

      {loading ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <Table columns={columns} rows={logs} onRowClick={setSelected} />
          <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={(p) => setFilters({ ...filters, page: p })} />
        </>
      )}

      <Drawer open={Boolean(selected)} onClose={() => setSelected(null)} title="Audit Entry Detail">
        {selected && (
          <div className="space-y-3 text-sm">
            <p><strong>Action:</strong> {selected.action}</p>
            <p><strong>Actor:</strong> {selected.actor?.displayName} ({selected.actor?.email} · {selected.actorRole})</p>
            <p><strong>Target:</strong> {selected.targetType} ({selected.targetId || 'N/A'})</p>
            <p><strong>Summary:</strong> {selected.summary}</p>
            {selected.reason && <p><strong>Reason:</strong> {selected.reason}</p>}
            <p><strong>IP:</strong> {selected.ip || '-'}</p>
            <p><strong>Timestamp:</strong> {formatAbsoluteTime(selected.createdAt)}</p>
          </div>
        )}
      </Drawer>
    </div>
  );
}
