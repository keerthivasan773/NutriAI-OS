import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { formatLocalDateYYYYMMDD } from '@/lib/utils';

export type ThemeMode = 'dark' | 'light';
export type WeightUnit = 'kg' | 'lb';
export type LengthUnit = 'cm' | 'in';

interface AppPreferencesState {
  theme: ThemeMode;
  weightUnit: WeightUnit;
  lengthUnit: LengthUnit;
  selectedDate: string;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setWeightUnit: (unit: WeightUnit) => void;
  setLengthUnit: (unit: LengthUnit) => void;
  setSelectedDate: (date: string) => void;
  hydratePreferencesFromServer: (prefs: {
    themePreference?: 'DARK' | 'LIGHT';
    weightUnit?: 'KG' | 'LB';
    lengthUnit?: 'CM' | 'IN';
  }) => void;
}

export const useAppStore = create<AppPreferencesState>()(
  persist(
    (set) => ({
      theme: 'dark',
      weightUnit: 'kg',
      lengthUnit: 'cm',
      selectedDate: formatLocalDateYYYYMMDD(),
      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
      setWeightUnit: (weightUnit) => set({ weightUnit }),
      setLengthUnit: (lengthUnit) => set({ lengthUnit }),
      setSelectedDate: (selectedDate) => set({ selectedDate }),
      hydratePreferencesFromServer: (prefs) =>
        set((state) => {
          const nextTheme: ThemeMode =
            prefs.themePreference === 'LIGHT'
              ? 'light'
              : prefs.themePreference === 'DARK'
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

          if (
            nextTheme === state.theme &&
            nextWeight === state.weightUnit &&
            nextLength === state.lengthUnit
          ) {
            return state;
          }

          return {
            theme: nextTheme,
            weightUnit: nextWeight,
            lengthUnit: nextLength,
          };
        }),
    }),
    {
      name: 'nutriai-ui-preferences',
      partialize: (state) => ({
        theme: state.theme,
        weightUnit: state.weightUnit,
        lengthUnit: state.lengthUnit,
      }),
    },
  ),
);
