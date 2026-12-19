import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../api/admin';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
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

export default function AdminUsersPage() {
  useDocumentTitle('User Management');
  const { isAdmin, user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [filters, setFilters] = useState({ q: '', role: '', status: '', page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selected, setSelected] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [suspendDays, setSuspendDays] = useState('7');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page: filters.page, limit: 20 };
      if (filters.q) params.q = filters.q;
      if (filters.role) params.role = filters.role;
      if (filters.status) params.status = filters.status;
      const res = await adminApi.listUsers(params);
      setUsers(res?.data || []);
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

  const openUser = async (row) => {
    try {
      const detail = await adminApi.getUser(row.id);
      setSelected(detail);
      setSuspendReason('');
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const runAction = async (fn, msg) => {
    setBusy(true);
    try {
      const updated = await fn();
      toast.success(msg);
      if (updated?.id) openUser(updated);
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'displayName', label: 'Name', render: (u) => <span className="font-semibold text-neutral-900">{u.displayName}</span> },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role', render: (u) => <Badge tone="blue">{u.role}</Badge> },
    {
      key: 'status',
      label: 'Status',
      render: (u) => <Badge tone={u.status === 'active' ? 'green' : u.status === 'suspended' ? 'red' : 'grey'}>{u.status}</Badge>,
    },
    { key: 'createdAt', label: 'Joined', render: (u) => formatRelativeTime(u.createdAt) },
  ];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-neutral-900">User Management</h1>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-3">
        <Input
          placeholder="Search name or email..."
          value={filters.q}
          onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
        />
        <Select value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value, page: 1 })}>
          <option value="">All roles</option>
          <option value="member">Member</option>
          <option value="moderator">Moderator</option>
          <option value="admin">Admin</option>
        </Select>
        <Select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="deactivated">Deactivated</option>
        </Select>
      </div>

      {loading ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <Table columns={columns} rows={users} onRowClick={openUser} />
          <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={(p) => setFilters({ ...filters, page: p })} />
        </>
      )}

      <Drawer open={Boolean(selected)} onClose={() => setSelected(null)} title="User Details">
        {selected && (
          <div className="space-y-4 text-sm">
            <div>
              <h3 className="text-lg font-bold text-neutral-900">{selected.displayName}</h3>
              <p className="text-neutral-600">{selected.email}</p>
              <div className="mt-2 flex gap-2">
                <Badge tone="blue">{selected.role}</Badge>
                <Badge tone={selected.status === 'active' ? 'green' : 'red'}>{selected.status}</Badge>
              </div>
            </div>

            {selected.counts && (
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-neutral-50 p-3 text-center">
                <div>
                  <p className="text-lg font-bold">{selected.counts.listingsCount}</p>
                  <p className="text-xs text-neutral-500">Listings</p>
                </div>
                <div>
                  <p className="text-lg font-bold">{selected.counts.claimsCount}</p>
                  <p className="text-xs text-neutral-500">Claims</p>
                </div>
                <div>
                  <p className="text-lg font-bold">{selected.counts.reportsAgainst}</p>
                  <p className="text-xs text-neutral-500">Reports</p>
                </div>
              </div>
            )}

            {selected.id !== currentUser?.id && (
              <div className="space-y-4 border-t border-neutral-100 pt-4">
                {selected.status === 'active' ? (
                  <div className="space-y-2">
                    <Textarea
                      label="Suspension reason"
                      rows={2}
                      value={suspendReason}
                      onChange={(e) => setSuspendReason(e.target.value)}
                    />
                    <Input
                      label="Duration (days, blank for indefinite)"
                      type="number"
                      min={1}
                      max={365}
                      value={suspendDays}
                      onChange={(e) => setSuspendDays(e.target.value)}
                    />
                    <Button
                      variant="danger"
                      size="sm"
                      loading={busy}
                      disabled={!suspendReason.trim()}
                      onClick={() =>
                        runAction(
                          () =>
                            adminApi.suspendUser(selected.id, {
                              reason: suspendReason.trim(),
                              durationDays: suspendDays ? parseInt(suspendDays, 10) : undefined,
                            }),
                          'User suspended.'
                        )
                      }
                    >
                      Suspend Account
                    </Button>
                  </div>
                ) : selected.status === 'suspended' ? (
                  <Button
                    variant="found"
                    size="sm"
                    loading={busy}
                    onClick={() => runAction(() => adminApi.reactivateUser(selected.id), 'User reactivated.')}
                  >
                    Reactivate Account
                  </Button>
                ) : null}

                <div>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busy}
                    onClick={() => runAction(() => adminApi.forceLogout(selected.id), 'All active sessions invalidated.')}
                  >
                    Force Logout
                  </Button>
                </div>

                {isAdmin && (
                  <div className="border-t border-neutral-100 pt-3">
                    <Select
                      label="Role (Admin only)"
                      value={selected.role}
                      onChange={(e) =>
                        runAction(() => adminApi.changeRole(selected.id, e.target.value), 'Role updated.')
                      }
                    >
                      <option value="member">member</option>
                      <option value="moderator">moderator</option>
                      <option value="admin">admin</option>
                    </Select>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
