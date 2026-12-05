import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { formatLocalDateYYYYMMDD } from '@/lib/utils';

export type ThemeMode = 'dark' | 'light';
export type WeightUnit = 'kg' | 'lb';
export type LengthUnit = 'cm' | 'in';

interface AppPreferencesState {
  theme: ThemeMode;
  themeLockedByUser: boolean;
  weightUnit: WeightUnit;
  lengthUnit: LengthUnit;
  selectedDate: string;
  setTheme: (theme: ThemeMode, options?: { lock?: boolean }) => void;
  toggleTheme: () => void;
  setWeightUnit: (unit: WeightUnit) => void;
  setLengthUnit: (unit: LengthUnit) => void;
  setSelectedDate: (date: string) => void;
  hydratePreferencesFromServer: (
    prefs: {
      themePreference?: 'DARK' | 'LIGHT';
      weightUnit?: 'KG' | 'LB';
      lengthUnit?: 'CM' | 'IN';
    },
    options?: { forceTheme?: boolean },
  ) => void;
}

export const useAppStore = create<AppPreferencesState>()(
  persist(
    (set) => ({
      theme: 'dark',
      themeLockedByUser: false,
      weightUnit: 'kg',
      lengthUnit: 'cm',
      selectedDate: formatLocalDateYYYYMMDD(),
      setTheme: (theme, options) =>
        set({
          theme,
          themeLockedByUser: options?.lock ?? true,
        }),
      toggleTheme: () =>
        set((state) => ({
          theme: state.theme === 'dark' ? 'light' : 'dark',
          themeLockedByUser: true,
        })),
      setWeightUnit: (weightUnit) => set({ weightUnit }),
      setLengthUnit: (lengthUnit) => set({ lengthUnit }),
      setSelectedDate: (selectedDate) => set({ selectedDate }),
      hydratePreferencesFromServer: (prefs, options) =>
        set((state) => {
          const canUpdateTheme =
            options?.forceTheme === true || !state.themeLockedByUser;
          const nextTheme: ThemeMode =
            canUpdateTheme && prefs.themePreference === 'LIGHT'
              ? 'light'
              : canUpdateTheme && prefs.themePreference === 'DARK'
                ? 'dark'
                : state.theme;
          const nextWeight: WeightUnit =
            prefs.weightUnit === 'LB'
              ? 'lb'
              : prefs.weightUnit === 'KG'
                ? 'kg'
                : state.weightUnit;
          const nextLength: LengthUnit =
            prefs.lengthUnit === 'IN'
              ? 'in'
              : prefs.lengthUnit === 'CM'
                ? 'cm'
                : state.lengthUnit;
          const nextLocked =
            options?.forceTheme === true ? true : state.themeLockedByUser;

          if (
            nextTheme === state.theme &&
            nextWeight === state.weightUnit &&
            nextLength === state.lengthUnit &&
            nextLocked === state.themeLockedByUser
          ) {
            return state;
          }

          return {
            theme: nextTheme,
            themeLockedByUser: nextLocked,
            weightUnit: nextWeight,
            lengthUnit: nextLength,
          };
        }),
    }),
    {
      name: 'nutriai-ui-preferences',
      partialize: (state) => ({
        theme: state.theme,
        themeLockedByUser: state.themeLockedByUser,
        weightUnit: state.weightUnit,
        lengthUnit: state.lengthUnit,
      }),
    },
  ),
);
