import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SpecularCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('specular-card p-4 sm:p-5', className)}>
      {children}
    </section>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
}

export function ActionButton({
  children,
  variant = 'primary',
  loading = false,
  disabled,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold hover:opacity-95',
    secondary:
      'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-hover)]',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]',
    danger:
      'bg-[var(--status-danger)]/15 text-[var(--status-danger)] border border-[var(--status-danger)]/30 hover:bg-[var(--status-danger)]/25',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'btn-tactile inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm hover:-translate-y-0.5 active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      {loading && <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function StatusBadge({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
}) {
  const tones = {
    neutral: 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
    success: 'bg-[var(--status-success)]/15 text-[var(--status-success)] border-[var(--status-success)]/30',
    warning: 'bg-[var(--status-warning)]/15 text-[var(--status-warning)] border-[var(--status-warning)]/30',
    danger: 'bg-[var(--status-danger)]/15 text-[var(--status-danger)] border-[var(--status-danger)]/30',
    info: 'bg-[var(--status-info)]/15 text-[var(--status-info)] border-[var(--status-info)]/30',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function MetricProgressBar({
  label,
  value,
  max,
  unit,
  colorClass = 'bg-[var(--accent-primary)]',
}: {
  label: string;
  value: number;
  max: number;
  unit: string;
  colorClass?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--text-secondary)] font-medium">{label}</span>
        <span className="tabular-nums font-semibold text-[var(--text-primary)]">
          {value.toFixed(0)} / {max.toFixed(0)} {unit}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
        <div
          className={cn(
            'h-full w-full origin-left rounded-full transition-transform duration-500 ease-[var(--ease-out-quint)]',
            colorClass,
          )}
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>
    </div>
  );
}

export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <SpecularCard className="space-y-3">
      <div className="skeleton-shimmer h-4 w-1/3 rounded-md" />
      {Array.from({ length: lines }).map((_, idx) => (
        <div key={idx} className="skeleton-shimmer h-3 w-full rounded-md" />
      ))}
    </SpecularCard>
  );
}

export function HonestEmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <SpecularCard className="flex flex-col items-start gap-3">
      {icon && (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-primary)]">
          {icon}
        </div>
      )}
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          {description}
        </p>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </SpecularCard>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <SpecularCard className="border-[var(--status-danger)]/35">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-danger)]" />
        <div className="flex-1 space-y-2">
          <p className="text-sm font-medium text-[var(--text-primary)]">{message}</p>
          {onRetry && (
            <ActionButton variant="secondary" onClick={onRetry}>
              Retry
            </ActionButton>
          )}
        </div>
      </div>
    </SpecularCard>
  );
}
