import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { CheckCircle2, Circle } from 'lucide-react';
import { getPasswordChecklist, getPasswordStrength, registerFormSchema } from '../../utils/validators';
import { extractApiError, extractFieldErrors } from '../../utils/formatters';
import { Button, Card, Checkbox, Input } from '../../components/ui';

export default function RegisterPage() {
  useDocumentTitle('Register', 'Create a privacy-first Lost & Found member account.');
  const { register: registerUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { acceptTerms: false },
  });

  const passwordVal = watch('password', '');
  const strength = getPasswordStrength(passwordVal);
  const checklist = getPasswordChecklist(passwordVal);

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await registerUser(values);
      toast.success('Account created! Welcome to Lost & Found.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(extractApiError(err));
      const fields = extractFieldErrors(err);
      Object.entries(fields).forEach(([k, msg]) => setError(k, { message: msg }));
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-neutral-900">Create your account</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Your email is always kept private and never published on listings.
        </p>

        {serverError && (
          <div role="alert" className="mt-4 rounded-xl border border-danger-200 bg-danger-50 p-3.5 text-sm text-danger-800">
            {serverError}
          </div>
        )}

        <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <Input
            label="Display name"
            autoComplete="name"
            required
            hint="2 to 50 characters. You can switch to 'Anonymous member' in privacy settings."
            error={errors.displayName?.message}
            {...register('displayName')}
          />

          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            required
            error={errors.email?.message}
            {...register('email')}
          />

          <div>
            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              required
              hint="Min 10 chars with uppercase, lowercase, number, and symbol."
              error={errors.password?.message}
              {...register('password')}
            />
            <div className="mt-2">
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
                <div
                  className={`transition-all ${strength.color}`}
                  style={{ width: `${(strength.score / 5) * 100}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] font-medium text-neutral-600">
                Strength: {strength.label}
              </p>
              <ul className="mt-2 space-y-1 text-[11px]">
                {checklist.map((rule) => (
                  <li
                    key={rule.label}
                    className={`flex items-center gap-1.5 ${
                      rule.met ? 'text-success-700 font-medium' : 'text-neutral-500'
                    }`}
                  >
                    {rule.met ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-success-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-neutral-300 shrink-0" aria-hidden="true" />
                    )}
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <Input
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            required
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <Checkbox
            label={
              <span>
                I accept the{' '}
                <Link to="/terms" className="font-semibold text-primary-700 hover:underline">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="font-semibold text-primary-700 hover:underline">
                  Privacy Policy
                </Link>
                .
              </span>
            }
            error={errors.acceptTerms?.message}
            {...register('acceptTerms')}
          />

          <Button type="submit" loading={isSubmitting} className="w-full">
            Create Account
          </Button>
        </form>

        <p className="mt-5 border-t border-neutral-100 pt-4 text-center text-sm text-neutral-600">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary-700 hover:underline">
            Log in
          </Link>
        </p>
      </Card>
    </div>
  );
}
