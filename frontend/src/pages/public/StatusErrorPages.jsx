import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Lock, SearchX, ShieldAlert } from 'lucide-react';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { COPY } from '../../content/copy';
import { Button } from '../../components/ui';

export function NotFoundPage() {
  useDocumentTitle('Not Found');
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 rounded-2xl bg-neutral-100 p-4 text-neutral-600">
        <SearchX className="h-10 w-10" aria-hidden="true" />
      </div>
      <h1 className="text-3xl font-bold text-neutral-900">404 — {COPY.errors.notFoundTitle}</h1>
      <p className="mt-2 text-sm text-neutral-600">{COPY.errors.notFoundBody}</p>
      <div className="mt-6 flex gap-3">
        <Link to="/"><Button>Go to Home</Button></Link>
        <Link to="/found"><Button variant="secondary">Browse Found</Button></Link>
      </div>
    </div>
  );
}

export function ForbiddenPage() {
  useDocumentTitle('Access Denied');
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 rounded-2xl bg-danger-100 p-4 text-danger-600">
        <ShieldAlert className="h-10 w-10" aria-hidden="true" />
      </div>
      <h1 className="text-3xl font-bold text-neutral-900">403 — {COPY.errors.forbiddenTitle}</h1>
      <p className="mt-2 text-sm text-neutral-600">{COPY.errors.forbiddenBody}</p>
      <div className="mt-6 flex gap-3">
        <Link to="/"><Button>Return Home</Button></Link>
        <Link to="/dashboard"><Button variant="secondary">Member Dashboard</Button></Link>
      </div>
    </div>
  );
}

export function SessionExpiredPage() {
  useDocumentTitle('Session Expired');
  const [params] = useSearchParams();
  const next = params.get('next');
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : '/login';

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 rounded-2xl bg-warning-100 p-4 text-warning-700">
        <Lock className="h-10 w-10" aria-hidden="true" />
      </div>
      <h1 className="text-3xl font-bold text-neutral-900">{COPY.errors.sessionExpiredTitle}</h1>
      <p className="mt-2 text-sm text-neutral-600">{COPY.errors.sessionExpiredBody}</p>
      <div className="mt-6 flex gap-3">
        <Link to={loginHref}><Button>Log in again</Button></Link>
        <Link to="/"><Button variant="secondary">Return Home</Button></Link>
      </div>
    </div>
  );
}
