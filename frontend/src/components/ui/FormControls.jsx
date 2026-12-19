import React, { useId, useState } from 'react';
import { ChevronDown, Eye, EyeOff } from 'lucide-react';

export const Input = React.forwardRef(function Input(
  { label, error, hint, id: providedId, className = '', required = false, type = 'text', ...props },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const resolvedType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-neutral-700">
          {label}
          {required && <span className="ml-0.5 text-danger-600" aria-hidden="true">*</span>}
        </label>
      )}
      <div className="relative">
        <input
          ref={ref}
          id={id}
          type={resolvedType}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          required={required}
          className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-neutral-900 placeholder-neutral-400 shadow-sm transition focus:outline-none focus:ring-2 disabled:bg-neutral-100 disabled:cursor-not-allowed ${
            isPassword ? 'pr-10' : ''
          } ${
            error
              ? 'border-danger-500 focus:border-danger-500 focus:ring-danger-200'
              : 'border-neutral-300 focus:border-primary-500 focus:ring-primary-200'
          } ${className}`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 cursor-pointer"
          >
            {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}
      </div>
      {hint && !error && (
        <p id={hintId} className="mt-1 text-xs text-neutral-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
});

export const Textarea = React.forwardRef(function Textarea(
  { label, error, hint, id: providedId, className = '', required = false, rows = 4, ...props },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-neutral-700">
          {label}
          {required && <span className="ml-0.5 text-danger-600" aria-hidden="true">*</span>}
        </label>
      )}
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        dir="auto"
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        required={required}
        className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-neutral-900 placeholder-neutral-400 shadow-sm transition focus:outline-none focus:ring-2 disabled:bg-neutral-100 ${
          error
            ? 'border-danger-500 focus:border-danger-500 focus:ring-danger-200'
            : 'border-neutral-300 focus:border-primary-500 focus:ring-primary-200'
        } ${className}`}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="mt-1 text-xs text-neutral-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
});

export const Select = React.forwardRef(function Select(
  { label, error, hint, id: providedId, children, className = '', style, required = false, ...props },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-neutral-700">
          {label}
          {required && <span className="ml-0.5 text-danger-600" aria-hidden="true">*</span>}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          required={required}
          style={{ WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none', backgroundImage: 'none', ...style }}
          className={`block w-full appearance-none rounded-lg border bg-white py-2 pl-3 pr-9 text-sm text-neutral-900 shadow-sm transition focus:outline-none focus:ring-2 disabled:bg-neutral-100 ${
            error
              ? 'border-danger-500 focus:border-danger-500 focus:ring-danger-200'
              : 'border-neutral-300 focus:border-primary-500 focus:ring-primary-200'
          } ${className}`}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
          aria-hidden="true"
        />
      </div>
      {hint && !error && (
        <p id={hintId} className="mt-1 text-xs text-neutral-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
});

export const Checkbox = React.forwardRef(function Checkbox(
  { label, error, id: providedId, className = '', ...props },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;
  const errorId = `${id}-error`;

  return (
    <div>
      <label htmlFor={id} className={`flex items-start gap-2.5 text-sm text-neutral-700 cursor-pointer ${className}`}>
        <input
          ref={ref}
          id={id}
          type="checkbox"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
          {...props}
        />
        <span>{label}</span>
      </label>
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
});
