import React, { useCallback, useEffect, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';
import { Badge, Button, Card, Checkbox, Input, Skeleton, Tabs } from '../../components/ui';

export default function AdminSettingsPage() {
  useDocumentTitle('Categories & Platform Settings');
  const toast = useToast();

  const [tab, setTab] = useState('categories');
  const [categories, setCategories] = useState([]);
  const [settings, setSettings] = useState({
    listingExpiryDays: 90,
    maxRenewals: 3,
    reminderDays: 7,
    matchMinScore: 55,
    applyToActiveListings: false,
  });
  const [contacts, setContacts] = useState([]);
  const [newCatName, setNewCatName] = useState('');
  const [newCatOrder, setNewCatOrder] = useState(12);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, setRes, msgRes] = await Promise.all([
        adminApi.listCategories(),
        adminApi.getSettings(),
        adminApi.listContactMessages({ limit: 30 }),
      ]);
      setCategories(cats || []);
      setSettings((prev) => ({ ...prev, ...setRes, applyToActiveListings: false }));
      setContacts(msgRes?.data || []);
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setSaving(true);
    try {
      await adminApi.createCategory({ name: newCatName.trim(), order: Number(newCatOrder) || 0 });
      setNewCatName('');
      toast.success('Category created.');
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCategory = async (cat) => {
    try {
      await adminApi.updateCategory(cat.id, { isActive: !cat.isActive });
      toast.success(`Category ${cat.isActive ? 'deactivated' : 'activated'}.`);
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminApi.updateSettings({
        listingExpiryDays: Number(settings.listingExpiryDays),
        maxRenewals: Number(settings.maxRenewals),
        reminderDays: Number(settings.reminderDays),
        matchMinScore: Number(settings.matchMinScore),
        applyToActiveListings: Boolean(settings.applyToActiveListings),
      });
      toast.success('Platform settings updated.');
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkContact = async (id, handled) => {
    try {
      await adminApi.markContactHandled(id, handled);
      toast.success('Updated contact status.');
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-neutral-900">Categories, Expiry & Support Inbox</h1>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'categories', label: 'Categories', count: categories.length },
          { id: 'expiry', label: 'Expiry & Match Rules' },
          { id: 'contacts', label: 'Contact Messages', count: contacts.filter((c) => !c.handled).length },
        ]}
      />

      {tab === 'categories' && (
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-3 text-base font-bold text-neutral-900">Add Category</h2>
            <form onSubmit={handleCreateCategory} className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[200px]">
                <Input label="Category name" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} required />
              </div>
              <div className="w-28">
                <Input label="Order" type="number" min={0} value={newCatOrder} onChange={(e) => setNewCatOrder(e.target.value)} />
              </div>
              <Button type="submit" loading={saving}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Create
              </Button>
            </form>
          </Card>

          <Card className="divide-y divide-neutral-100">
            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold text-neutral-900">
                    {c.name}{' '}
                    <span className="text-xs font-normal text-neutral-400">(order: {c.order})</span>
                  </p>
                  <p className="text-xs text-neutral-500">Slug: {c.slug}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={c.isActive ? 'green' : 'grey'}>{c.isActive ? 'Active' : 'Inactive'}</Badge>
                  <Button size="sm" variant="secondary" onClick={() => handleToggleCategory(c)}>
                    {c.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'expiry' && (
        <Card className="p-6">
          <form onSubmit={handleSaveSettings} className="space-y-4 max-w-lg">
            <Input
              label="Default listing expiry days (7 to 365)"
              type="number"
              min={7}
              max={365}
              value={settings.listingExpiryDays}
              onChange={(e) => setSettings({ ...settings, listingExpiryDays: e.target.value })}
            />
            <Input
              label="Maximum renewals per listing (0 to 10)"
              type="number"
              min={0}
              max={10}
              value={settings.maxRenewals}
              onChange={(e) => setSettings({ ...settings, maxRenewals: e.target.value })}
            />
            <Input
              label="Pre-expiry reminder days (1 to 30)"
              type="number"
              min={1}
              max={30}
              value={settings.reminderDays}
              onChange={(e) => setSettings({ ...settings, reminderDays: e.target.value })}
            />
            <Input
              label="Possible-match minimum score threshold (20 to 95)"
              type="number"
              min={20}
              max={95}
              value={settings.matchMinScore}
              onChange={(e) => setSettings({ ...settings, matchMinScore: e.target.value })}
            />
            <Checkbox
              label="Apply updated expiry days retroactively to currently active listings"
              checked={Boolean(settings.applyToActiveListings)}
              onChange={(e) => setSettings({ ...settings, applyToActiveListings: e.target.checked })}
            />
            <Button type="submit" loading={saving}>Save Settings</Button>
          </form>
        </Card>
      )}

      {tab === 'contacts' && (
        <div className="space-y-3">
          {contacts.length === 0 ? (
            <Card className="p-6 text-sm text-neutral-500">No contact inquiries yet.</Card>
          ) : (
            contacts.map((m) => (
              <Card key={m.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge tone={m.handled ? 'green' : 'amber'}>{m.handled ? 'Handled' : 'Open'}</Badge>
                    <span className="font-bold text-neutral-900">{m.subject}</span>
                  </div>
                  <p className="text-xs text-neutral-500">
                    From {m.name} ({m.email}) · {formatRelativeTime(m.createdAt)}
                  </p>
                  <p className="text-sm text-neutral-700 whitespace-pre-wrap">{m.message}</p>
                </div>
                <Button
                  size="sm"
                  variant={m.handled ? 'secondary' : 'primary'}
                  onClick={() => handleMarkContact(m.id, !m.handled)}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {m.handled ? 'Reopen' : 'Mark Handled'}
                </Button>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
