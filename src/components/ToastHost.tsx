import React from 'react';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastHostProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastHost: React.FC<ToastHostProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="toast-enter pointer-events-auto glass-panel border border-outline-variant rounded-xl px-4 py-3 shadow-[0_14px_36px_rgba(11,28,48,0.12)] flex items-center gap-2.5"
        >
          {toast.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />}
          {toast.tone === 'error' && <AlertCircle className="w-4 h-4 text-error shrink-0" />}
          {toast.tone === 'info' && <Info className="w-4 h-4 text-primary shrink-0" />}
          <span className="text-body-sm font-medium text-on-surface flex-1">{toast.text}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => onDismiss(toast.id)}
            className="text-on-surface-variant hover:text-on-surface"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
