import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  ClipboardCheck,
  FolderKanban,
  MessageSquare,
  PlusCircle,
  Search,
} from 'lucide-react';
import { usersApi } from '../../api/users';
import { claimsApi } from '../../api/claims';
import { useAuth } from '../../hooks/useAuth';
import { useNotifications } from '../../context/NotificationContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { CLAIM_STATUS_META, LISTING_STATUS_META } from '../../utils/constants';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';
import { Button, Card, ErrorState, Skeleton, StatusBadge } from '../../components/ui';

export default function DashboardPage() {
  useDocumentTitle('Dashboard', 'Your Lost & Found activity summary and quick actions.');
  const { user } = useAuth();
  const { unreadMessages, unreadNotifications, recentNotifications } = useNotifications();

  const [summary, setSummary] = useState(null);
  const [recentListings, setRecentListings] = useState([]);
  const [attentionClaims, setAttentionClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [sum, myL, receivedC, sentC] = await Promise.all([
        usersApi.getSummary(),
        usersApi.getMyListings({ limit: 4 }),
        claimsApi.list({ role: 'finder', limit: 6 }),
        claimsApi.list({ role: 'claimant', limit: 6 }),
      ]);
      setSummary(sum);
      setRecentListings(myL?.data?.items || []);

      const needsAction = [
        ...(receivedC?.data || []).filter((c) => ['submitted', 'under_review', 'accepted'].includes(c.status)),
        ...(sentC?.data || []).filter((c) => ['info_requested', 'accepted'].includes(c.status)),
      ].slice(0, 5);
      setAttentionClaims(needsAction);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const tiles = [
    {
      label: 'Open listings',
      value: (summary?.openListings || 0) + (summary?.claimPending || 0),
      icon: FolderKanban,
      to: '/my-listings',
      tone: 'bg-primary-50 text-primary-700',
    },
    {
      label: 'Pending claims',
      value: summary?.pendingClaims || 0,
      icon: ClipboardCheck,
      to: '/claims',
      tone: 'bg-warning-50 text-warning-700',
    },
    {
      label: 'Unread messages',
      value: unreadMessages,
      icon: MessageSquare,
      to: '/messages',
      tone: 'bg-secondary-50 text-secondary-700',
    },
    {
      label: 'Unread notifications',
      value: unreadNotifications,
      icon: Bell,
      to: '/notifications',
      tone: 'bg-danger-50 text-danger-700',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">
            Welcome back, {user?.displayName}
          </h1>
          <p className="text-sm text-neutral-600">
            Manage your reports, review private claims, and track possible matches.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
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
          <Link to="/found">
            <Button variant="secondary" size="sm">
              <Search className="h-4 w-4" aria-hidden="true" />
              Search
            </Button>
          </Link>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {tiles.map((t) => (
              <Link key={t.label} to={t.to}>
                <Card hover className="p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-neutral-500">{t.label}</span>
                    <span className={`rounded-lg p-2 ${t.tone}`}>
                      <t.icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                  {loading ? (
                    <Skeleton className="mt-3 h-7 w-14" />
                  ) : (
                    <p className="mt-2 text-2xl font-bold text-neutral-900">{t.value}</p>
                  )}
                </Card>
              </Link>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Needs Attention */}
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-neutral-900">Needs your attention</h2>
                <Link to="/claims" className="text-xs font-semibold text-primary-700 hover:underline">
                  All claims
                </Link>
              </div>
              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-14" />
                  <Skeleton className="h-14" />
                </div>
              ) : attentionClaims.length === 0 ? (
                <p className="text-sm text-neutral-500">You are all caught up — no pending claim actions.</p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {attentionClaims.map((c) => (
                    <Link
                      key={c.id}
                      to={`/claims/${c.id}`}
                      className="flex items-center justify-between gap-3 py-3 hover:bg-neutral-50 rounded-lg px-2 -mx-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-neutral-900">
                          {c.listing?.title || 'Listing claim'}
                        </p>
                        <p className="text-xs text-neutral-500">
                          Updated {formatRelativeTime(c.updatedAt)}
                        </p>
                      </div>
                      <StatusBadge status={c.status} metaMap={CLAIM_STATUS_META} />
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            {/* Recent Notifications */}
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-neutral-900">Recent notifications</h2>
                <Link to="/notifications" className="text-xs font-semibold text-primary-700 hover:underline">
                  View all
                </Link>
              </div>
              {recentNotifications.length === 0 ? (
                <p className="text-sm text-neutral-500">No recent notifications.</p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {recentNotifications.slice(0, 5).map((n) => (
                    <Link
                      key={n.id}
                      to={n.link || '/notifications'}
                      className="block py-2.5 hover:bg-neutral-50 rounded-lg px-2 -mx-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-neutral-900">{n.title}</p>
                        <span className="text-xs text-neutral-400">{formatRelativeTime(n.createdAt)}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-neutral-600">{n.body}</p>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* My Recent Listings */}
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-neutral-900">My recent listings</h2>
              <Link to="/my-listings" className="text-xs font-semibold text-primary-700 hover:underline">
                Manage all ({(summary?.openListings || 0) + (summary?.resolvedListings || 0)})
              </Link>
            </div>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            ) : recentListings.length === 0 ? (
              <p className="text-sm text-neutral-500">
                You haven&apos;t posted any listings yet. Use the buttons above to report a lost or found item.
              </p>
            ) : (
              <div className="divide-y divide-neutral-100">
                {recentListings.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <Link
                        to={`/my-listings/${l.id}`}
                        className="text-sm font-semibold text-neutral-900 hover:text-primary-700 hover:underline"
                      >
                        {l.title}
                      </Link>
                      <p className="text-xs text-neutral-500">
                        {l.type.toUpperCase()} · {l.location?.city} · {formatRelativeTime(l.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={l.status} metaMap={LISTING_STATUS_META} />
                      <Link to={`/my-listings/${l.id}`}>
                        <Button size="sm" variant="secondary">Manage</Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
