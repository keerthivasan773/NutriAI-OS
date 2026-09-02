import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../../domain/models/unit_preferences.dart';

abstract class UnitPreferencesStorage {
  Future<UnitPreferences> loadPreferences();
  Future<void> saveWeightUnit(WeightUnit weightUnit);
  Future<void> saveEnergyUnit(EnergyUnit energyUnit);
  Future<void> clear();
}

class UnitPreferencesStorageImpl implements UnitPreferencesStorage {
  const UnitPreferencesStorageImpl(this._storage);
  final FlutterSecureStorage _storage;

  static const String _weightUnitKey = 'pref_weight_unit';
  static const String _energyUnitKey = 'pref_energy_unit';

  @override
  Future<UnitPreferences> loadPreferences() async {
    try {
      final weightStr = await _storage.read(key: _weightUnitKey);
      final energyStr = await _storage.read(key: _energyUnitKey);

      return UnitPreferences(
        weightUnit: WeightUnit.parse(weightStr),
        energyUnit: EnergyUnit.parse(energyStr),
      );
    } catch (_) {
      // Safe fallback on missing or corrupted preference storage
      return const UnitPreferences();
    }
  }

  @override
  Future<void> saveWeightUnit(WeightUnit weightUnit) async {
    await _storage.write(key: _weightUnitKey, value: weightUnit.name);
  }

  @override
  Future<void> saveEnergyUnit(EnergyUnit energyUnit) async {
    await _storage.write(key: _energyUnitKey, value: energyUnit.name);
  }

  @override
  Future<void> clear() async {
    await _storage.delete(key: _weightUnitKey);
    await _storage.delete(key: _energyUnitKey);
  }
}
