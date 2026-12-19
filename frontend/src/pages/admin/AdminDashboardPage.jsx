import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../api/admin';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';
import { Button, Card, ErrorState, Skeleton } from '../../components/ui';
import { TrendChart } from '../../components/admin/TrendChart';

export default function AdminDashboardPage() {
  useDocumentTitle('Admin Dashboard');
  const { isAdmin } = useAuth();
  const [stats, setStats] = useState(null);
  const [trends, setTrends] = useState({ dailySeries: [], topCategories: [] });
  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, t] = await Promise.all([adminApi.getStats(), adminApi.getTrends(30)]);
      setStats(s);
      setTrends(t);
      if (isAdmin) {
        const a = await adminApi.listAuditLogs({ limit: 5 }).catch(() => ({ data: [] }));
        setAudits(a?.data || []);
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;

  const cards = [
    { label: 'Open Lost Reports', value: stats?.openLost },
    { label: 'Open Found Reports', value: stats?.openFound },
    { label: 'Pending Review', value: stats?.pendingReview, to: '/admin/listings?status=pending_review' },
    { label: 'Pending Claims', value: stats?.pendingClaims },
    { label: 'Disputed Claims', value: stats?.disputedClaims, to: '/admin/claims', alert: (stats?.disputedClaims || 0) > 0 },
    { label: 'Open User Reports', value: stats?.openReports, to: '/admin/reports', alert: (stats?.openReports || 0) > 0 },
    { label: 'Resolved (7d / 30d)', value: stats ? `${stats.resolved7d} / ${stats.resolved30d}` : null },
    { label: 'New Members (7d)', value: stats?.newMembers7d },
    { label: 'Suspended Accounts', value: stats?.suspendedUsers, to: '/admin/users?status=suspended' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Moderation & Admin Dashboard</h1>
          <p className="text-sm text-neutral-600">Platform overview, queues, and 30-day trends.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/claims">
            <Button size="sm" variant="warning">Disputed Claims ({stats?.disputedClaims || 0})</Button>
          </Link>
          <Link to="/admin/reports">
            <Button size="sm" variant="danger">User Reports ({stats?.openReports || 0})</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => (
          <Card key={c.label} className={`p-4 ${c.alert ? 'border-warning-300 bg-warning-50/40' : ''}`}>
            <p className="text-xs font-medium text-neutral-500">{c.label}</p>
            {loading ? (
              <Skeleton className="mt-2 h-7 w-14" />
            ) : (
              <p className="mt-1.5 text-2xl font-bold text-neutral-900">{c.value ?? 0}</p>
            )}
            {c.to && (
              <Link to={c.to} className="mt-2 inline-block text-xs font-semibold text-primary-700 hover:underline">
                Open queue →
              </Link>
            )}
          </Card>
        ))}
      </div>

      {!loading && <TrendChart dailySeries={trends.dailySeries} topCategories={trends.topCategories} />}

      {isAdmin && (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-neutral-900">Recent Audit Entries</h2>
            <Link to="/admin/audit" className="text-xs font-semibold text-primary-700 hover:underline">
              Full audit log
            </Link>
          </div>
          {audits.length === 0 ? (
            <p className="text-sm text-neutral-500">No audit records yet.</p>
          ) : (
            <div className="divide-y divide-neutral-100 text-sm">
              {audits.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-semibold text-neutral-900">{a.action}</span>
                    <span className="ml-2 text-neutral-600">{a.summary}</span>
                  </div>
                  <span className="text-xs text-neutral-400">
                    {a.actor?.displayName || 'Staff'} · {formatRelativeTime(a.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
