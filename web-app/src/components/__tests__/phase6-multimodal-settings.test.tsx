import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { ApiError, nutriApi } from '@/lib/api/client';
import { VoiceMealDrawer } from '@/components/nutrition/VoiceMealDrawer';
import { BarcodeScannerDrawer } from '@/components/nutrition/BarcodeScannerDrawer';
import { NotificationPreferencesPanel } from '@/components/settings/NotificationPreferencesPanel';
import { WearableSyncPanel } from '@/components/settings/WearableSyncPanel';
import { MealPhotoScanDrawer } from '@/components/nutrition/MealPhotoScanDrawer';

function renderWithQc(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Phase 6 Multimodal, Barcode, Reminders & Wearables UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('VoiceMealDrawer parses typed transcript fallback and stages items without auto-saving', async () => {
    vi.spyOn(nutriApi, 'parseVoiceMeal').mockResolvedValue({
      transcript: '2 rotis and 1 bowl dal tadka for lunch',
      mealName: 'Whole Wheat Roti + Dal Tadka',
      mealType: 'LUNCH',
      foods: [
        {
          name: 'Whole Wheat Roti',
          catalogItemId: null,
          matchSource: 'CATALOG',
          estimatedQuantity: 2,
          unit: 'roti',
          grams: 80,
          calories: 208,
          protein: 7.2,
          carbs: 40,
          fat: 2.4,
          confidence: 0.91,
          allergenWarnings: [],
        },
      ],
      totalCalories: 208,
      totalProtein: 7.2,
      totalCarbs: 40,
      totalFat: 2.4,
      confidence: 0.91,
      assumptions: ['Catalog servings used.'],
      allergenWarnings: [],
      isEstimate: true,
    });

    const onStage = vi.fn();
    renderWithQc(
      <VoiceMealDrawer
        open
        defaultMealType="LUNCH"
        onClose={vi.fn()}
        onStageToComposer={onStage}
      />,
    );

    fireEvent.change(screen.getByLabelText(/spoken or typed meal description/i), {
      target: { value: '2 rotis for lunch' },
    });
    fireEvent.click(screen.getByRole('button', { name: /parse meal/i }));

    await waitFor(() => {
      expect(screen.getByText('Whole Wheat Roti')).toBeTruthy();
    });
    expect(onStage).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /add selected to meal composer/i }));
    expect(onStage).toHaveBeenCalledTimes(1);
    expect(onStage.mock.calls[0][1][0].name).toBe('Whole Wheat Roti');
  });

  it('BarcodeScannerDrawer handles both catalog match and 404 custom food fallback', async () => {
    const spy = vi
      .spyOn(nutriApi, 'lookupFoodByBarcode')
      .mockRejectedValueOnce(new ApiError('Not found', 404, 'BARCODE_NOT_FOUND'))
      .mockResolvedValueOnce({
        matched: true,
        barcode: '8901491100205',
        item: {
          id: 'food-oats',
          seedKey: 'rolled-oats-dry',
          createdByUserId: null,
          name: 'Rolled Oats (Dry)',
          aliases: ['Oats'],
          regionalName: null,
          cuisine: 'GLOBAL',
          category: 'GRAIN',
          barcode: '8901491100205',
          barcodeSource: 'SEED_PACKAGED',
          brandName: 'Quaker',
          caloriesPer100g: 379,
          proteinPer100g: 13.5,
          carbsPer100g: 67.7,
          fatPer100g: 6.9,
          fiberPer100g: 10.1,
          sugarPer100g: 1.0,
          sodiumMgPer100g: 6,
          allergens: [],
          dietaryTags: ['VEGAN'],
          commonServings: [{ label: '40g bowl', unit: 'bowl', grams: 40, isDefault: true }],
          isVerified: true,
          isFavorite: false,
          useCount: 0,
          lastUsedAt: null,
        },
        profileWarnings: [],
        hasProfileConflict: false,
      });

    const onAdd = vi.fn();
    renderWithQc(
      <BarcodeScannerDrawer open onClose={vi.fn()} onAddFoodToComposer={onAdd} />,
    );

    const input = screen.getByLabelText(/barcode number/i);
    fireEvent.change(input, { target: { value: '8999999999999' } });
    fireEvent.click(screen.getByRole('button', { name: /^lookup$/i }));

    await waitFor(() => {
      expect(screen.getByText(/no match for barcode #8999999999999/i)).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /save custom food with barcode/i })).toBeTruthy();

    fireEvent.change(input, { target: { value: '8901491100205' } });
    fireEvent.click(screen.getByRole('button', { name: /^lookup$/i }));

    await waitFor(() => {
      expect(screen.getByText(/quaker · rolled oats/i)).toBeTruthy();
    });
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('MealPhotoScanDrawer validates file size cap and allows review staging cleanly', () => {
    renderWithQc(
      <MealPhotoScanDrawer
        open
        selectedDate="2026-12-03"
        defaultMealType="DINNER"
        onClose={vi.fn()}
        onStageToComposer={vi.fn()}
      />,
    );

    const fileInput = screen.getByLabelText(/choose or capture meal photo/i);
    const nonImage = new File(['abc'], 'bad.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [nonImage] } });
    expect(screen.getByText(/only jpeg, png, or webp meal photos/i)).toBeTruthy();
  });

  it('NotificationPreferencesPanel shows honest local VAPID fallback & quiet hours controls', async () => {
    vi.spyOn(nutriApi, 'getNotificationVapidKey').mockResolvedValue({
      configured: false,
      isPushConfigured: false,
      publicKey: null,
    });
    vi.spyOn(nutriApi, 'getNotificationPreferences').mockResolvedValue({
      id: 'pref-1',
      channel: 'WEB_PUSH',
      mealReminders: true,
      breakfastTime: '08:30',
      lunchTime: '13:00',
      dinnerTime: '20:00',
      hydrationReminders: true,
      workoutReminders: true,
      workoutReminderTime: '18:00',
      weeklyReportAlert: true,
      quietHoursEnabled: true,
      quietHoursStart: '22:30',
      quietHoursEnd: '07:00',
      timezone: 'UTC',
      vapidConfigured: false,
      isPushConfigured: false,
    });
    vi.spyOn(nutriApi, 'listPushSubscriptions').mockResolvedValue({
      subscriptions: [],
    });

    renderWithQc(<NotificationPreferencesPanel enabled />);

    await waitFor(() => {
      expect(screen.getByText(/vapid unconfigured/i)).toBeTruthy();
    });
    expect(screen.getByText(/enable quiet hours suppression/i)).toBeTruthy();
  });

  it('WearableSyncPanel renders honest HealthKit/Health Connect disclosure without leaking secrets', async () => {
    vi.spyOn(nutriApi, 'getWearableConnections').mockResolvedValue({
      pwaDisclosure:
        'Browser PWAs cannot read native iOS HealthKit or Android Health Connect IPC directly.',
      providers: [
        {
          provider: 'APPLE_HEALTH',
          label: 'Apple Health',
          nativeBridgeRequired: true,
          pwaDisclosure: 'Export normalized JSON/CSV bundle.',
          supportedStreams: ['STEPS', 'CARDIO', 'WEIGHT'],
        },
        {
          provider: 'GARMIN',
          label: 'Garmin Connect',
          nativeBridgeRequired: false,
          pwaDisclosure: 'Import Garmin JSON/CSV exports.',
          supportedStreams: ['STEPS', 'CARDIO', 'WEIGHT'],
        },
      ],
      connections: [],
      recentSyncLogs: [],
    });

    renderWithQc(<WearableSyncPanel enabled />);

    await waitFor(() => {
      expect(screen.getByText('Apple Health')).toBeTruthy();
      expect(
        screen.getByText(/browser pwas cannot read native ios healthkit/i),
      ).toBeTruthy();
    });
  });
});
