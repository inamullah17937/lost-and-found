import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { authApi } from '../../api/auth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { getPasswordStrength, passwordPolicySchema } from '../../utils/validators';
import { extractApiError } from '../../utils/formatters';
import { Button, Card, Input } from '../../components/ui';

export default function ResetPasswordPage() {
  useDocumentTitle('Reset Password');
  const { token } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const strength = getPasswordStrength(newPassword);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const parsed = passwordPolicySchema.safeParse(newPassword);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Password does not meet policy.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({ token, newPassword });
      toast.success('Password reset successfully. Please log in.');
      navigate('/login');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-neutral-900">Set a new password</h1>
        <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
              {error}
            </div>
          )}
          <div>
            <Input
              label="New password"
              type="password"
              required
              autoComplete="new-password"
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
          <Input
            label="Confirm new password"
            type="password"
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          <Button type="submit" loading={loading} className="w-full">
            Reset Password
          </Button>
          <p className="text-center text-xs">
            <Link to="/login" className="text-primary-700 hover:underline">Back to Login</Link>
          </p>
        </form>
      </Card>
    </div>
  );
}
