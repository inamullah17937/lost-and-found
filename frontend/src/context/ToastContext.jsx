import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message, type = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      // Section 11.3: Auto-dismiss 5s; error toasts persist until closed
      if (type !== 'error') {
        setTimeout(() => removeToast(id), 5000);
      }
      return id;
    },
    [removeToast]
  );

  const toast = {
    success: (m) => addToast(m, 'success'),
    error: (m) => addToast(m, 'error'),
    warning: (m) => addToast(m, 'warning'),
    info: (m) => addToast(m, 'info'),
  };

  const icons = {
    success: <CheckCircle2 className="h-5 w-5 text-success-600 shrink-0" aria-hidden="true" />,
    error: <XCircle className="h-5 w-5 text-danger-600 shrink-0" aria-hidden="true" />,
    warning: <AlertTriangle className="h-5 w-5 text-warning-600 shrink-0" aria-hidden="true" />,
    info: <Info className="h-5 w-5 text-primary-600 shrink-0" aria-hidden="true" />,
  };

  const styles = {
    success: 'border-success-200 bg-success-50 text-success-900',
    error: 'border-danger-200 bg-danger-50 text-danger-900',
    warning: 'border-warning-200 bg-warning-50 text-warning-900',
    info: 'border-primary-200 bg-primary-50 text-primary-900',
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-elevated transition ${styles[t.type] || styles.info}`}
          >
            {icons[t.type] || icons.info}
            <p className="text-sm font-medium flex-1">{t.message}</p>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-neutral-500 hover:bg-white/60 hover:text-neutral-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
