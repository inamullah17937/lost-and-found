import React, { useEffect, useRef } from 'react';
import { X, AlertTriangle, ShieldCheck } from 'lucide-react';
import { Button } from './Primitives';
import { COPY } from '../../content/copy';

/**
 * Accessible Modal with focus trap, Esc key close, and focus restoration (ACC-06).
 */
export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  const dialogRef = useRef(null);
  const previousActiveRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    previousActiveRef.current = document.activeElement;

    const container = dialogRef.current;
    const focusables = container?.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusables?.length) {
      focusables[0].focus();
    } else {
      container?.focus();
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && focusables?.length) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previousActiveRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/60 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-elevated`}
      >
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-neutral-100 pb-3">
          <h2 className="text-lg font-bold text-neutral-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * Confirmation dialog for destructive/irreversible actions (UI-05, Section 11.3).
 * Focus defaults to Cancel button.
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  loading = false,
}) {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => cancelRef.current?.focus(), 10);
    }
  }, [open]);

  if (!open) return null;

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="flex items-start gap-3">
        <div
          className={`rounded-full p-2 shrink-0 ${
            destructive ? 'bg-danger-100 text-danger-600' : 'bg-warning-100 text-warning-600'
          }`}
        >
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm text-neutral-700 leading-relaxed">{message}</p>
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button ref={cancelRef} variant="secondary" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

/**
 * Slide-over Drawer (UI-02) used for mobile filter panels and admin inspection drawers.
 */
export function Drawer({ open, onClose, title, side = 'right', children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const sideClass = side === 'left' ? 'left-0' : 'right-0';

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-900/50"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`fixed top-0 bottom-0 ${sideClass} w-full max-w-md overflow-y-auto bg-white p-5 shadow-elevated`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-neutral-200 pb-3">
          <h2 className="text-lg font-bold text-neutral-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * Persistent, dismissible safety tip banner for claim & messaging screens (UI-08).
 */
export function SafetyBanner({ className = '', dismissible = true }) {
  const [dismissed, setDismissed] = React.useState(false);
  if (dismissed) return null;

  return (
    <div
      role="region"
      aria-label="Safety tip"
      className={`flex items-start gap-3 rounded-xl border border-secondary-200 bg-secondary-50 p-3.5 text-sm text-secondary-700 ${className}`}
    >
      <ShieldCheck className="h-5 w-5 shrink-0 text-secondary-600 mt-0.5" aria-hidden="true" />
      <div className="flex-1">
        <p className="font-semibold text-neutral-900">{COPY.safety.bannerTitle}</p>
        <p className="mt-0.5 text-xs sm:text-sm text-neutral-700">{COPY.safety.bannerText}</p>
      </div>
      {dismissible && (
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss safety tip"
          className="rounded p-1 text-neutral-500 hover:bg-white/70 hover:text-neutral-800"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
