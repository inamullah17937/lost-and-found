import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Upload } from 'lucide-react';
import { usersApi } from '../../api/users';
import { authApi } from '../../api/auth';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { getPasswordStrength, passwordPolicySchema } from '../../utils/validators';
import { extractApiError } from '../../utils/formatters';
import {
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  Input,
  Modal,
  Skeleton,
  Tabs,
  Textarea,
} from '../../components/ui';

export default function SettingsPage() {
  useDocumentTitle('Profile & Privacy Settings');
  const { setUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Profile fields
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [bio, setBio] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [initialEmail, setInitialEmail] = useState('');

  // Privacy fields
  const [showDisplayName, setShowDisplayName] = useState(true);
  const [allowMessages, setAllowMessages] = useState(true);
  const [notify, setNotify] = useState({
    claims: true,
    messages: true,
    matches: true,
    listings: true,
    emailAlerts: false,
  });

  // Security fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deactivateModal, setDeactivateModal] = useState(false);
  const [deactivatePassword, setDeactivatePassword] = useState('');
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  useEffect(() => {
    usersApi
      .getMe()
      .then((u) => {
        setDisplayName(u.displayName || '');
        setEmail(u.email || '');
        setInitialEmail(u.email || '');
        setBio(u.profile?.bio || '');
        setCity(u.profile?.city || '');
        setPhone(u.profile?.phone || '');
        setAvatarUrl(u.profile?.avatarUrl || '');
        setShowDisplayName(u.privacy?.showDisplayName !== false);
        setAllowMessages(u.privacy?.allowMessages !== false);
        setNotify({
          claims: u.privacy?.notify?.claims !== false,
          messages: u.privacy?.notify?.messages !== false,
          matches: u.privacy?.notify?.matches !== false,
          listings: u.privacy?.notify?.listings !== false,
          emailAlerts: Boolean(u.privacy?.notify?.emailAlerts),
        });
      })
      .catch((err) => toast.error(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { displayName, bio, city, phone };
      if (email.trim().toLowerCase() !== initialEmail.toLowerCase()) {
        payload.email = email;
        payload.currentPassword = emailPassword;
      }
      const updated = await usersApi.updateMe(payload);
      setUser(updated);
      setInitialEmail(updated.email);
      setEmailPassword('');
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const updated = await usersApi.uploadAvatar(file);
      setUser(updated);
      setAvatarUrl(updated.profile?.avatarUrl || '');
      toast.success('Avatar updated.');
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleSavePrivacy = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await usersApi.updateMe({
        privacy: { showDisplayName, allowMessages, notify },
      });
      setUser(updated);
      toast.success('Privacy settings saved.');
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const parsed = passwordPolicySchema.safeParse(newPassword);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || 'Password does not meet policy.');
      return;
    }
    setSaving(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Password changed. Earlier sessions have been invalidated.');
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    try {
      const data = await usersApi.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'lost-and-found-export.json';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Data exported.');
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleDeactivate = async () => {
    setSaving(true);
    try {
      await authApi.deactivate({ password: deactivatePassword });
      await logout();
      toast.info('Your account has been deactivated and anonymised.');
      navigate('/');
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
      setConfirmDeactivate(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const strength = getPasswordStrength(newPassword);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold text-neutral-900">Profile & Privacy Settings</h1>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'profile', label: 'Profile' },
          { id: 'privacy', label: 'Privacy & Notifications' },
          { id: 'security', label: 'Security' },
          { id: 'data', label: 'Your Data' },
        ]}
      />

      {tab === 'profile' && (
        <Card className="p-6 space-y-6">
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img src={avatarUrl} alt="Your avatar" className="h-16 w-16 rounded-full object-cover border" />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-100 text-xl font-bold text-primary-700">
                {displayName?.charAt(0)?.toUpperCase() || 'M'}
              </div>
            )}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload Avatar
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAvatarChange} />
            </label>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <Input label="Display name" required minLength={2} maxLength={50} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            <Input label="Email address (private — never shared)" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            {email.trim().toLowerCase() !== initialEmail.toLowerCase() && (
              <Input
                label="Current password (required to change email)"
                type="password"
                required
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
              />
            )}
            <Textarea label="Bio (optional, max 280 chars)" rows={3} maxLength={280} value={bio} onChange={(e) => setBio(e.target.value)} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Broad city / area (optional)" value={city} onChange={(e) => setCity(e.target.value)} />
              <Input
                label="Phone number (optional — strictly private)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                hint="Never exposed on public endpoints or to other members."
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={saving}>Save Profile</Button>
            </div>
          </form>
        </Card>
      )}

      {tab === 'privacy' && (
        <Card className="p-6">
          <form onSubmit={handleSavePrivacy} className="space-y-5">
            <div className="space-y-3">
              <h2 className="text-base font-bold text-neutral-900">Visibility & Messaging</h2>
              <Checkbox
                label="Show my display name publicly on listings (if unchecked, listings show 'Anonymous member')"
                checked={showDisplayName}
                onChange={(e) => setShowDisplayName(e.target.checked)}
              />
              <Checkbox
                label="Allow direct inquiries on my listings (if unchecked, members can only submit formal claims)"
                checked={allowMessages}
                onChange={(e) => setAllowMessages(e.target.checked)}
              />
            </div>

            <div className="space-y-3 border-t border-neutral-100 pt-4">
              <h2 className="text-base font-bold text-neutral-900">In-App Notifications</h2>
              <p className="text-xs text-neutral-500">
                Security and account notices cannot be disabled.
              </p>
              <Checkbox
                label="Claims & verification updates"
                checked={notify.claims}
                onChange={(e) => setNotify({ ...notify, claims: e.target.checked })}
              />
              <Checkbox
                label="Private messages & inquiries"
                checked={notify.messages}
                onChange={(e) => setNotify({ ...notify, messages: e.target.checked })}
              />
              <Checkbox
                label="Possible match suggestions (unconfirmed)"
                checked={notify.matches}
                onChange={(e) => setNotify({ ...notify, matches: e.target.checked })}
              />
              <Checkbox
                label="Listing expiry & status updates"
                checked={notify.listings}
                onChange={(e) => setNotify({ ...notify, listings: e.target.checked })}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={saving}>Save Privacy Preferences</Button>
            </div>
          </form>
        </Card>
      )}

      {tab === 'security' && (
        <div className="space-y-5">
          <Card className="p-6">
            <h2 className="mb-4 text-base font-bold text-neutral-900">Change Password</h2>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <Input
                label="Current password"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <div>
                <Input
                  label="New password"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <div className="mt-2">
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
                    <div className={`transition-all ${strength.color}`} style={{ width: `${(strength.score / 5) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-neutral-600">Strength: {strength.label}</p>
                </div>
              </div>
              <Button type="submit" loading={saving}>Update Password</Button>
            </form>
          </Card>

          <Card className="border-danger-200 p-6">
            <h2 className="text-base font-bold text-danger-800">Deactivate Account</h2>
            <p className="mt-1 text-sm text-neutral-600">
              Deactivating archives your active listings and anonymises your personal profile fields.
              Existing claims and messages are retained in pseudonymised form for dispute audit.
            </p>
            <Button variant="danger" className="mt-4" onClick={() => setDeactivateModal(true)}>
              Deactivate My Account
            </Button>
          </Card>
        </div>
      )}

      {tab === 'data' && (
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold text-neutral-900">Export Personal Data (JSON)</h2>
          <p className="text-sm text-neutral-600">
            Download a JSON copy of your profile settings, your listings, and claims you authored.
          </p>
          <Button variant="secondary" onClick={handleExport}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download My Data (.json)
          </Button>
        </Card>
      )}

      <Modal open={deactivateModal} onClose={() => setDeactivateModal(false)} title="Confirm Account Deactivation">
        <div className="space-y-4">
          <Input
            label="Enter your password to deactivate"
            type="password"
            required
            value={deactivatePassword}
            onChange={(e) => setDeactivatePassword(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeactivateModal(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={!deactivatePassword}
              onClick={() => setConfirmDeactivate(true)}
            >
              Continue
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDeactivate}
        onClose={() => setConfirmDeactivate(false)}
        onConfirm={handleDeactivate}
        title="Permanently deactivate account?"
        message="Your profile will be anonymised and your active listings closed. This cannot be undone."
        confirmLabel="Deactivate Account"
        loading={saving}
      />
    </div>
  );
}
