import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/datasources/unit_preferences_storage.dart';
import '../../domain/models/unit_preferences.dart';
import 'profile_state.dart';

class ProfileController extends StateNotifier<ProfileState> {
  ProfileController({
    required UnitPreferencesStorage preferencesStorage,
  })  : _preferencesStorage = preferencesStorage,
        super(const ProfileState()) {
    _init();
  }

  final UnitPreferencesStorage _preferencesStorage;

  Future<void> _init() async {
    final preferences = await _preferencesStorage.loadPreferences();
    state = state.copyWith(preferences: preferences);
  }

  Future<void> setWeightUnit(WeightUnit unit) async {
    final updatedPrefs = state.preferences.copyWith(weightUnit: unit);
    state = state.copyWith(preferences: updatedPrefs);
    await _preferencesStorage.saveWeightUnit(unit);
  }

  Future<void> setEnergyUnit(EnergyUnit unit) async {
    final updatedPrefs = state.preferences.copyWith(energyUnit: unit);
    state = state.copyWith(preferences: updatedPrefs);
    await _preferencesStorage.saveEnergyUnit(unit);
  }

  Future<void> executeLogout(Future<void> Function() logoutAction) async {
    state = state.copyWith(isLoggingOut: true, errorMessage: () => null);
    try {
      await logoutAction();
    } catch (e) {
      state = state.copyWith(
        isLoggingOut: false,
        errorMessage: () => e.toString(),
      );
    }
  }
}
