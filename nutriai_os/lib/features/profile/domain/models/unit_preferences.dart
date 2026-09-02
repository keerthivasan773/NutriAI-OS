import 'package:equatable/equatable.dart';

enum WeightUnit {
  kg,
  lbs;

  String get label {
    switch (this) {
      case WeightUnit.kg:
        return 'kg';
      case WeightUnit.lbs:
        return 'lbs';
    }
  }

  static WeightUnit parse(String? value) {
    if (value == 'lbs') return WeightUnit.lbs;
    return WeightUnit.kg;
  }
}

enum EnergyUnit {
  kcal,
  kJ;

  String get label {
    switch (this) {
      case EnergyUnit.kcal:
        return 'kcal';
      case EnergyUnit.kJ:
        return 'kJ';
    }
  }

  static EnergyUnit parse(String? value) {
    if (value == 'kJ') return EnergyUnit.kJ;
    return EnergyUnit.kcal;
  }
}

class UnitPreferences extends Equatable {
  const UnitPreferences({
    this.weightUnit = WeightUnit.kg,
    this.energyUnit = EnergyUnit.kcal,
  });

  final WeightUnit weightUnit;
  final EnergyUnit energyUnit;

  UnitPreferences copyWith({
    WeightUnit? weightUnit,
    EnergyUnit? energyUnit,
  }) {
    return UnitPreferences(
      weightUnit: weightUnit ?? this.weightUnit,
      energyUnit: energyUnit ?? this.energyUnit,
    );
  }

  @override
  List<Object?> get props => [weightUnit, energyUnit];
}
