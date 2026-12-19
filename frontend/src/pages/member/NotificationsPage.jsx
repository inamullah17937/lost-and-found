import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationsApi } from '../../api/notifications';
import { useNotifications } from '../../context/NotificationContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { extractApiError, formatAbsoluteTime, formatRelativeTime } from '../../utils/formatters';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
  Skeleton,
  Tabs,
} from '../../components/ui';

export default function NotificationsPage() {
  useDocumentTitle('Notifications');
  const navigate = useNavigate();
  const { refreshCounts, markAllRead, markOneRead } = useNotifications();

  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await notificationsApi.list({
        unread: filter === 'unread' ? 'true' : undefined,
        page,
        limit: 20,
      });
      setItems(res?.data || []);
      setMeta(res?.meta || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkAll = async () => {
    await markAllRead();
    load();
  };

  const handleOpen = async (n) => {
    if (!n.readAt) {
      await markOneRead(n.id);
      refreshCounts();
    }
    if (n.link) navigate(n.link);
    else load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-neutral-900">Notifications</h1>
        <Button variant="secondary" size="sm" onClick={handleMarkAll}>
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
          Mark all as read
        </Button>
      </div>

      <Tabs
        active={filter}
        onChange={(id) => {
          setFilter(id);
          setPage(1);
        }}
        tabs={[
          { id: 'all', label: 'All' },
          { id: 'unread', label: 'Unread' },
        ]}
      />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="Updates about your claims, matches, messages, and listings will appear here."
        />
      ) : (
        <Card className="divide-y divide-neutral-100">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex items-start justify-between gap-3 p-4 transition hover:bg-neutral-50 ${
                !n.readAt ? 'bg-primary-50/40' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => handleOpen(n)}
                className="flex-1 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  {!n.readAt && <span className="h-2 w-2 rounded-full bg-primary-600 shrink-0" />}
                  <p className="text-sm font-semibold text-neutral-900">{n.title}</p>
                </div>
                <p className="mt-1 text-xs sm:text-sm text-neutral-600">{n.body}</p>
                <time
                  dateTime={n.createdAt}
                  title={formatAbsoluteTime(n.createdAt)}
                  className="mt-1 block text-xs text-neutral-400"
                >
                  {formatRelativeTime(n.createdAt)}
                </time>
              </button>
              {!n.readAt && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await markOneRead(n.id);
                    load();
                  }}
                >
                  Mark read
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
      <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
    </div>
  );
}
