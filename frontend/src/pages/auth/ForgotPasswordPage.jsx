import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../../api/auth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { extractApiError } from '../../utils/formatters';
import { Button, Card, Input } from '../../components/ui';

export default function ForgotPasswordPage() {
  useDocumentTitle('Forgot Password');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authApi.forgotPassword({ email });
      setMessage(
        res?.message || 'If an account exists for that email, a password reset link has been generated.'
      );
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-neutral-900">Forgot your password?</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Enter your email address and we will generate a single-use 30-minute reset link if an account exists.
        </p>

        {message ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-success-200 bg-success-50 p-4 text-sm text-success-800">
              {message}
            </div>
            <Link to="/login" className="block">
              <Button variant="secondary" className="w-full">
                Back to Login
              </Button>
            </Link>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
                {error}
              </div>
            )}
            <Input
              label="Email address"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" loading={loading} className="w-full">
              Request Reset Link
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
