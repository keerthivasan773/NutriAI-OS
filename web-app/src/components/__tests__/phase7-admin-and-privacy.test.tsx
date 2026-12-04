import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockReplace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

import { nutriApi } from '@/lib/api/client';
import { AdminConsole } from '@/components/admin/AdminConsole';
import { AccountPrivacyPanel } from '@/components/settings/AccountPrivacyPanel';

function renderWithQc(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Phase 7 Admin Console (M15) & Privacy Panel (M14)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockReplace.mockReset();
  });

  it('AdminConsole renders live overview metrics and upgrades user planTier to PRO', async () => {
    vi.spyOn(nutriApi, 'getAdminOverview').mockResolvedValue({
      databaseStatus: 'connected',
      uptimeSeconds: 120,
      users: { total: 12, active: 11, deleted: 1, pro: 3, admin: 1 },
      catalogs: {
        globalFoods: 40,
        customFoods: 2,
        globalExercises: 35,
        customExercises: 1,
      },
      aiTelemetry: {
        requests24h: 18,
        cost24hUsd: 0.004,
        requests30d: 140,
        promptTokens30d: 25000,
        responseTokens30d: 14000,
        cost30dUsd: 0.019,
      },
      wearableSyncs7d: 5,
      auditLogsTotal: 9,
      generatedAt: '2026-12-03T12:00:00.000Z',
    });

    vi.spyOn(nutriApi, 'getAdminUsers').mockResolvedValue({
      items: [
        {
          id: 'u-1',
          email: 'member@nutriai.local',
          name: 'Member One',
          role: 'USER',
          planTier: 'FREE',
          isDeleted: false,
          deletedAt: null,
          onboardingCompleted: true,
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, limit: 25, total: 1 },
    });

    const updateSpy = vi.spyOn(nutriApi, 'updateAdminUser').mockResolvedValue({
      id: 'u-1',
      email: 'member@nutriai.local',
      name: 'Member One',
      role: 'USER',
      planTier: 'PRO',
      isDeleted: false,
      deletedAt: null,
      onboardingCompleted: true,
      createdAt: '2026-12-01T00:00:00.000Z',
    });

    renderWithQc(<AdminConsole currentUserId="admin-self" />);

    await waitFor(() => {
      expect(screen.getByText(/DB: connected/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('tab', { name: /users & tiers/i }));
    await waitFor(() => {
      expect(screen.getByText('member@nutriai.local')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /upgrade pro/i }));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith('u-1', { planTier: 'PRO' });
    });
  });

  it('AccountPrivacyPanel exports JSON archive and confirms password before account deletion', async () => {
    const exportSpy = vi
      .spyOn(nutriApi, 'downloadMyDataExport')
      .mockResolvedValue();
    const deleteSpy = vi
      .spyOn(nutriApi, 'deleteMyAccount')
      .mockResolvedValue({ deleted: true, deletedAt: '2026-12-03T12:00:00.000Z' });
    const logoutSpy = vi
      .spyOn(nutriApi, 'logout')
      .mockResolvedValue({ loggedOut: true } as never);

    renderWithQc(<AccountPrivacyPanel authenticated userRole="USER" />);

    fireEvent.click(screen.getByRole('button', { name: /export my data/i }));
    await waitFor(() => {
      expect(exportSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/downloaded cleanly/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /delete my account/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter current password/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /confirm permanent deletion/i }),
    );

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('Password123!');
      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith('/login');
    });
  });
});
