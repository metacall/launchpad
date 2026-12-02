import type { ReactNode } from 'react';
import { clsx } from 'clsx';
import { AlertTriangle, X } from 'lucide-react';

interface ErrorStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Full-area error state. The counterpart to EmptyState for failed requests. */
export function ErrorState({ title, description, icon, action, className }: ErrorStateProps) {
  return (
    <div
      className={clsx('flex flex-col items-center justify-center py-16 text-center', className)}
      role="alert"
    >
      <div className="mb-4 text-[--color-text-muted]">{icon ?? <AlertTriangle size={28} />}</div>
      <p className="text-sm font-semibold text-[--color-text-primary]">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-[--color-text-muted]">{description}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

interface ErrorBannerProps {
  message: string;
  onDismiss?: () => void;
  className?: string;
}

/** Compact inline banner for recoverable errors, with an optional dismiss button. */
export function ErrorBanner({ message, onDismiss, className }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={clsx(
        'flex items-start gap-3 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700',
        className,
      )}
    >
      <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 break-words">{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Clear error"
          className="shrink-0 text-red-400 transition-colors hover:text-red-700 focus-visible:outline-2 focus-visible:outline-red-600"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
