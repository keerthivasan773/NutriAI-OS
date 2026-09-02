import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/features/profile/data/datasources/unit_preferences_storage.dart';
import 'package:nutriai_os/features/profile/domain/models/unit_preferences.dart';
import 'package:nutriai_os/features/profile/presentation/controllers/profile_controller.dart';

class MockUnitPreferencesStorage extends Mock
    implements UnitPreferencesStorage {}

void main() {
  setUpAll(() {
    registerFallbackValue(WeightUnit.kg);
    registerFallbackValue(EnergyUnit.kcal);
  });

  group('ProfileController Tests', () {
    late MockUnitPreferencesStorage mockStorage;
    late ProfileController controller;

    setUp(() {
      mockStorage = MockUnitPreferencesStorage();
      when(() => mockStorage.loadPreferences()).thenAnswer(
        (_) async => const UnitPreferences(
          weightUnit: WeightUnit.kg,
          energyUnit: EnergyUnit.kcal,
        ),
      );
      when(() => mockStorage.saveWeightUnit(any())).thenAnswer((_) async {});
      when(() => mockStorage.saveEnergyUnit(any())).thenAnswer((_) async {});
    });

    test('initializes with loaded unit preferences from storage', () async {
      controller = ProfileController(preferencesStorage: mockStorage);
      await pumpEventQueue();

      expect(controller.state.preferences.weightUnit, WeightUnit.kg);
      expect(controller.state.preferences.energyUnit, EnergyUnit.kcal);
      expect(controller.state.isLoggingOut, isFalse);
    });

    test('setWeightUnit updates state and persists to storage', () async {
      controller = ProfileController(preferencesStorage: mockStorage);
      await pumpEventQueue();

      await controller.setWeightUnit(WeightUnit.lbs);

      expect(controller.state.preferences.weightUnit, WeightUnit.lbs);
      verify(() => mockStorage.saveWeightUnit(WeightUnit.lbs)).called(1);
    });

    test('setEnergyUnit updates state and persists to storage', () async {
      controller = ProfileController(preferencesStorage: mockStorage);
      await pumpEventQueue();

      await controller.setEnergyUnit(EnergyUnit.kJ);

      expect(controller.state.preferences.energyUnit, EnergyUnit.kJ);
      verify(() => mockStorage.saveEnergyUnit(EnergyUnit.kJ)).called(1);
    });

    test('executeLogout triggers action and sets isLoggingOut state', () async {
      controller = ProfileController(preferencesStorage: mockStorage);
      await pumpEventQueue();

      var logoutCalled = false;
      final logoutFuture = controller.executeLogout(() async {
        logoutCalled = true;
      });

      expect(controller.state.isLoggingOut, isTrue);
      await logoutFuture;
      expect(logoutCalled, isTrue);
    });
  });
}
