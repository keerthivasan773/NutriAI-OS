'use client';

import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';

const subscribeReducedMotion = (onStoreChange: () => void) => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener?.('change', onStoreChange);
  return () => mq.removeEventListener?.('change', onStoreChange);
};

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  );
}

export function PageTransition({
  routeKey,
  children,
  className,
}: {
  routeKey: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div key={routeKey} className={cn('motion-enter', className)}>
      {children}
    </div>
  );
}

export function StaggerGroup({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn('motion-stagger', className)}>{children}</div>;
}

export function AnimatedCount({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  className,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(value);
  const previousRef = useRef<number>(value);

  useEffect(() => {
    if (
      reducedMotion ||
      typeof window === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function'
    ) {
      previousRef.current = value;
      return;
    }

    const startVal = previousRef.current;
    const delta = value - startVal;
    previousRef.current = value;
    if (Math.abs(delta) < 0.001) {
      return;
    }

    const durationMs = 420;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(startVal + delta * eased);
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        setDisplayValue(value);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [value, reducedMotion]);

  const effective = reducedMotion ? value : displayValue;
  const formatted = Number.isFinite(effective)
    ? effective.toFixed(decimals)
    : value.toFixed(decimals);

  return (
    <span className={cn('tabular-nums', className)}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

export function RadialProgressRing({
  value,
  max = 100,
  size = 84,
  strokeWidth = 8,
  color = 'var(--accent-primary)',
  label,
  centerValue,
  ariaLabel,
}: {
  value: number | null;
  max?: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label: string;
  centerValue: string;
  ariaLabel?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const safeValue = value === null ? 0 : Math.min(max, Math.max(0, value));
  const ratio = max > 0 ? safeValue / max : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference * (1 - ratio);
  const [strokeDashoffset, setStrokeDashoffset] = useState<number>(circumference);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') {
      return;
    }
    const id = window.requestAnimationFrame(() => {
      setStrokeDashoffset(targetOffset);
    });
    return () => window.cancelAnimationFrame(id);
  }, [targetOffset, reducedMotion]);

  const renderedOffset = reducedMotion ? targetOffset : strokeDashoffset;

  return (
    <div className="flex flex-col items-center gap-1.5 text-center">
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
        role="progressbar"
        aria-label={ariaLabel ?? label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value ?? 0}
      >
        <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--bg-surface)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={value === null ? 'var(--border-subtle)' : color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={renderedOffset}
            className="transition-[stroke-dashoffset] duration-500 ease-[var(--ease-out-quint)]"
          />
        </svg>
        <span className="tabular-nums absolute text-xs font-bold text-[var(--text-primary)]">
          {centerValue}
        </span>
      </div>
      <span className="text-[11px] font-medium text-[var(--text-secondary)]">
        {label}
      </span>
    </div>
  );
}

export function SparklineTrend({
  points,
  color = 'var(--accent-primary)',
  height = 56,
  ariaLabel,
  emptyText = 'Insufficient trend data yet',
}: {
  points: number[];
  color?: string;
  height?: number;
  ariaLabel: string;
  emptyText?: string;
}) {
  const gradId = useId();
  const reducedMotion = usePrefersReducedMotion();
  const [drawn, setDrawn] = useState<boolean>(false);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') {
      return;
    }
    const id = window.requestAnimationFrame(() => setDrawn(true));
    return () => window.cancelAnimationFrame(id);
  }, [points.length, reducedMotion]);

  if (points.length < 2) {
    return (
      <div className="flex h-14 items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] px-2 text-[11px] text-[var(--text-muted)]">
        {emptyText}
      </div>
    );
  }

  const isDrawn = reducedMotion || drawn;
  const width = 220;
  const padX = 8;
  const padY = 8;
  const minVal = Math.min(...points);
  const maxVal = Math.max(...points);
  const span = Math.max(0.001, maxVal - minVal);

  const coords = points.map((val, idx) => {
    const x =
      padX + (idx / Math.max(1, points.length - 1)) * (width - padX * 2);
    const y =
      height -
      padY -
      ((val - minVal) / span) * Math.max(4, height - padY * 2);
    return { x, y };
  });

  const polylineStr = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaStr = `${polylineStr} ${coords[coords.length - 1].x.toFixed(1)},${height} ${coords[0].x.toFixed(1)},${height}`;
  const pathLengthEstimate = 520;
  const last = coords[coords.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full overflow-visible"
      style={{ height }}
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <polygon
        points={areaStr}
        fill={`url(#${gradId})`}
        className={cn(
          'transition-opacity duration-500',
          isDrawn ? 'opacity-100' : 'opacity-0',
        )}
      />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polylineStr}
        strokeDasharray={pathLengthEstimate}
        strokeDashoffset={isDrawn ? 0 : pathLengthEstimate}
        className="transition-[stroke-dashoffset] duration-700 ease-[var(--ease-out-quint)]"
      />
      <circle
        cx={last.x}
        cy={last.y}
        r="4"
        fill={color}
        className={cn(
          'transition-opacity duration-300 delay-200',
          isDrawn ? 'opacity-100' : 'opacity-0',
        )}
      />
    </svg>
  );
}
