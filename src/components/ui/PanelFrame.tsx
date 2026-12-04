import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { useFinNexusStore } from '../../store/useFinNexusStore';

interface PanelFrameProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  loading?: boolean;
  empty?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyAction?: ReactNode;
  error?: string | null;
  onRetry?: () => void;
  className?: string;
  bodyClassName?: string;
  glow?: 'none' | 'accent' | 'anomaly';
  children: ReactNode;
}

export function PanelFrame({
  title,
  subtitle,
  action,
  loading = false,
  empty = false,
  emptyTitle = 'No records yet',
  emptyMessage = 'Live events will populate this panel automatically as transactions arrive.',
  emptyAction,
  error = null,
  onRetry,
  className = '',
  bodyClassName = '',
  glow = 'none',
  children,
}: PanelFrameProps) {
  const simulatedState = useFinNexusStore((s) => s.simulatedPanelState);

  const effectiveLoading = loading || simulatedState === 'loading';
  const effectiveError =
    error || (simulatedState === 'error' ? 'Simulated backend timeout while loading panel data.' : null);
  const effectiveEmpty = !effectiveLoading && !effectiveError && (empty || simulatedState === 'empty');

  const glowClass =
    glow === 'anomaly'
      ? 'fn-glow-anomaly'
      : glow === 'accent'
        ? 'fn-glow-accent'
        : '';

  return (
    <section
      className={`fn-panel rounded-xl flex flex-col min-w-0 ${glowClass} ${className}`}
      aria-label={title}
    >
      <header className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-800/80">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-100 tracking-tight truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
      </header>

      <div className={`p-5 flex-1 min-w-0 ${bodyClassName}`}>
        {effectiveLoading ? (
          <div className="space-y-3" role="status" aria-label={`Loading ${title}`}>
            <div className="h-4 w-2/5 rounded bg-slate-800/90 animate-pulse" />
            <div className="h-24 w-full rounded-lg bg-slate-800/70 animate-pulse" />
            <div className="grid grid-cols-3 gap-3">
              <div className="h-10 rounded bg-slate-800/70 animate-pulse" />
              <div className="h-10 rounded bg-slate-800/70 animate-pulse" />
              <div className="h-10 rounded bg-slate-800/70 animate-pulse" />
            </div>
          </div>
        ) : effectiveError ? (
          <div
            className="flex flex-col items-center justify-center text-center py-8 px-4 gap-3"
            role="alert"
          >
            <AlertTriangle className="w-7 h-7 text-rose-400" aria-hidden="true" />
            <div className="space-y-1 max-w-md">
              <p className="text-sm font-semibold text-rose-200">Unable to load panel data</p>
              <p className="text-xs text-slate-400">{effectiveError}</p>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-800 text-slate-100 border border-slate-700 hover:border-sky-400/50 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry Sync
              </button>
            )}
          </div>
        ) : effectiveEmpty ? (
          <div className="flex flex-col items-center justify-center text-center py-8 px-4 gap-3">
            <Inbox className="w-7 h-7 text-slate-500" aria-hidden="true" />
            <div className="space-y-1 max-w-sm">
              <p className="text-sm font-medium text-slate-200">{emptyTitle}</p>
              <p className="text-xs text-slate-400">{emptyMessage}</p>
            </div>
            {emptyAction}
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
