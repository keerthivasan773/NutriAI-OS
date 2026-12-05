import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { useAppStore } from '@/stores/app-store';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

vi.mock('@/hooks/use-session', () => ({
  useSession: () => ({
    authenticated: false,
    user: null,
    isLoading: false,
    refetch: vi.fn(),
    invalidateSession: vi.fn(),
  }),
}));

describe('AppShell', () => {
  it('renders all 5 primary mobile bottom navigation tabs and supports theme toggling', () => {
    const queryClient = new QueryClient();
    useAppStore.setState({ theme: 'dark' });

    render(
      <QueryClientProvider client={queryClient}>
        <AppShell>
          <div>Dashboard Child Content</div>
        </AppShell>
      </QueryClientProvider>,
    );

    const mobileNav = screen.getByRole('navigation', {
      name: 'Mobile bottom navigation',
    });
    expect(screen.getAllByText('ATHLONIX').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByAltText('ATHLONIX logo').length).toBeGreaterThanOrEqual(1);
    expect(mobileNav).toBeInTheDocument();
    expect(mobileNav).toHaveTextContent('Home');
    expect(mobileNav).toHaveTextContent('Nutrition');
    expect(mobileNav).toHaveTextContent('Workout');
    expect(mobileNav).toHaveTextContent('Progress');
    expect(mobileNav).toHaveTextContent('AI Coach');

    const toggleButton = screen.getByRole('button', {
      name: 'Switch to light theme',
    });
    fireEvent.click(toggleButton);
    expect(useAppStore.getState().theme).toBe('light');
  });
});
