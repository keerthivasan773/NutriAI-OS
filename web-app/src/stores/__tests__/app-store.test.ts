import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../app-store';

describe('useAppStore sticky theme preferences', () => {
  beforeEach(() => {
    useAppStore.setState({
      theme: 'dark',
      themeLockedByUser: false,
      weightUnit: 'kg',
      lengthUnit: 'cm',
    });
  });

  it('hydrates server theme initially when user has not explicitly locked theme', () => {
    useAppStore.getState().hydratePreferencesFromServer({
      themePreference: 'LIGHT',
      weightUnit: 'LB',
      lengthUnit: 'IN',
    });

    const state = useAppStore.getState();
    expect(state.theme).toBe('light');
    expect(state.themeLockedByUser).toBe(false);
    expect(state.weightUnit).toBe('lb');
    expect(state.lengthUnit).toBe('in');
  });

  it('does not revert user-toggled theme when switching routes re-hydrates stale profile', () => {
    useAppStore.getState().toggleTheme();
    expect(useAppStore.getState().theme).toBe('light');
    expect(useAppStore.getState().themeLockedByUser).toBe(true);

    // Simulated route navigation to /home, /workout, /progress where server profile still returns DARK
    useAppStore.getState().hydratePreferencesFromServer({
      themePreference: 'DARK',
      weightUnit: 'LB',
    });

    const state = useAppStore.getState();
    expect(state.theme).toBe('light');
    expect(state.themeLockedByUser).toBe(true);
    expect(state.weightUnit).toBe('lb');
  });

  it('updates theme when forceTheme is true (explicit settings save)', () => {
    useAppStore.getState().toggleTheme();
    expect(useAppStore.getState().theme).toBe('light');

    useAppStore.getState().hydratePreferencesFromServer(
      { themePreference: 'DARK' },
      { forceTheme: true },
    );

    const state = useAppStore.getState();
    expect(state.theme).toBe('dark');
    expect(state.themeLockedByUser).toBe(true);
  });
});
