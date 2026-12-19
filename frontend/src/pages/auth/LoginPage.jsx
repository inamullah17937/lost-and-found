import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { loginFormSchema } from '../../utils/validators';
import { extractApiError } from '../../utils/formatters';
import { Button, Card, Input } from '../../components/ui';

export default function LoginPage() {
  useDocumentTitle('Log In', 'Sign in to your Lost & Found account.');
  const { login, suspendedNotice } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextPath = params.get('next') || '/dashboard';
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginFormSchema) });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await login(values);
      toast.success('Welcome back!');
      navigate(nextPath.startsWith('/') ? nextPath : '/dashboard', { replace: true });
    } catch (err) {
      setServerError(extractApiError(err));
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-neutral-900">Log in to Lost & Found</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Sign in to report items, submit private claims, and message members safely.
        </p>

        {(suspendedNotice || serverError) && (
          <div role="alert" className="mt-4 rounded-xl border border-danger-200 bg-danger-50 p-3.5 text-sm text-danger-800">
            {serverError || suspendedNotice}
          </div>
        )}

        <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            required
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            error={errors.password?.message}
            {...register('password')}
          />

          <div className="flex items-center justify-end">
            <Link to="/forgot-password" className="text-xs font-semibold text-primary-700 hover:underline">
              Forgot your password?
            </Link>
          </div>

          <Button type="submit" loading={isSubmitting} className="w-full">
            Log in
          </Button>
        </form>

        <p className="mt-5 border-t border-neutral-100 pt-4 text-center text-sm text-neutral-600">
          New to Lost & Found?{' '}
          <Link to="/register" className="font-semibold text-primary-700 hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}
