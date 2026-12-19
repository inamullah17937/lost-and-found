import React from 'react';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) {
  const variants = {
    primary: 'bg-primary-600 text-white hover:bg-primary-700 focus-visible:ring-primary-500 shadow-sm',
    secondary: 'bg-white text-neutral-700 border border-neutral-300 hover:bg-neutral-50 focus-visible:ring-primary-500 shadow-sm',
    danger: 'bg-danger-600 text-white hover:bg-danger-700 focus-visible:ring-danger-500 shadow-sm',
    ghost: 'bg-transparent text-neutral-700 hover:bg-neutral-100 focus-visible:ring-primary-500',
    lost: 'bg-lost-600 text-white hover:bg-lost-700 focus-visible:ring-lost-600 shadow-sm',
    found: 'bg-found-600 text-white hover:bg-found-700 focus-visible:ring-found-600 shadow-sm',
    warning: 'bg-warning-500 text-white hover:bg-warning-600 focus-visible:ring-warning-500 shadow-sm',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs sm:text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  );
}

export function Spinner({ size = 'md', className = '' }) {
  const dims = { sm: 'h-4 w-4', md: 'h-6 w-6', lg: 'h-9 w-9' };
  return (
    <svg
      className={`animate-spin text-current ${dims[size] || dims.md} ${className}`}
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

export function LoadingPage({ message = 'Loading...' }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-neutral-500" role="status">
      <Spinner size="lg" className="text-primary-600" />
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
}

export function Card({ children, className = '', hover = false, ...props }) {
  return (
    <div
      className={`rounded-xl border border-neutral-200 bg-white shadow-card ${hover ? 'transition hover:shadow-elevated hover:-translate-y-0.5' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'neutral', className = '' }) {
  const tones = {
    green: 'bg-success-100 text-success-700 border-success-200',
    amber: 'bg-warning-100 text-warning-700 border-warning-200',
    blue: 'bg-primary-100 text-primary-700 border-primary-200',
    red: 'bg-danger-100 text-danger-700 border-danger-200',
    grey: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    neutral: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    lost: 'bg-lost-100 text-lost-700 border-lost-200',
    found: 'bg-found-100 text-found-700 border-found-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone] || tones.neutral} ${className}`}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status, metaMap }) {
  const entry = metaMap?.[status] || { label: status || 'Unknown', tone: 'grey' };
  const dotColors = {
    green: 'bg-success-600',
    amber: 'bg-warning-600',
    blue: 'bg-primary-600',
    red: 'bg-danger-600',
    grey: 'bg-neutral-500',
  };
  return (
    <Badge tone={entry.tone}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColors[entry.tone] || 'bg-neutral-500'}`} aria-hidden="true" />
      <span>{entry.label}</span>
    </Badge>
  );
}
