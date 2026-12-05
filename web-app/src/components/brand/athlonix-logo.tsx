import React from 'react';
import { cn } from '@/lib/utils';

/**
 * Brand mark component rendering the ATHLONIX lightning emblem.
 */
export function AthlonixLogo({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/athlonix-logo.png"
      alt="ATHLONIX logo"
      width={size}
      height={size}
      className={cn(
        'shrink-0 rounded-xl bg-[#19183B] object-cover shadow-sm',
        className,
      )}
    />
  );
}
