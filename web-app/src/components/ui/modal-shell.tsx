'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

const emptySubscribe = () => () => {};

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

interface VisualViewportBox {
  top: number;
  height: number;
}

/**
 * Shared portal dialog backdrop that renders above app navigation layers (z-[80])
 * and adapts its height/offset to window.visualViewport when a mobile soft keyboard opens.
 */
export function ModalViewportShell({
  children,
  ariaLabel,
  ariaLabelledBy,
  panelClassName,
  backdropClassName,
}: {
  children: React.ReactNode;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  panelClassName?: string;
  backdropClassName?: string;
}) {
  const hydrated = useIsHydrated();
  const [viewportBox, setViewportBox] = useState<VisualViewportBox | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) {
      return;
    }
    const vv = window.visualViewport;
    const syncViewport = () => {
      setViewportBox({
        top: Math.max(0, Math.round(vv.offsetTop)),
        height: Math.max(240, Math.round(vv.height)),
      });
    };
    syncViewport();
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
    return () => {
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
    };
  }, []);

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      style={
        viewportBox
          ? { top: `${viewportBox.top}px`, height: `${viewportBox.height}px` }
          : undefined
      }
      className={cn(
        'fixed inset-x-0 top-0 z-[80] flex h-[100dvh] items-start justify-center bg-black/75 p-2 sm:items-center sm:p-4',
        backdropClassName,
      )}
    >
      <div
        className={cn(
          'flex max-h-full w-full flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl',
          panelClassName,
        )}
      >
        {children}
      </div>
    </div>
  );

  if (hydrated && typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }

  return content;
}
