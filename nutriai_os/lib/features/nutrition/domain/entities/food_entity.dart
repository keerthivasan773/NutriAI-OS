import 'package:equatable/equatable.dart';

class FoodEntity extends Equatable {
  const FoodEntity({
    required this.id,
    required this.name,
    this.barcode,
    this.brand,
    required this.calories,
    required this.protein,
    required this.carbohydrates,
    required this.fat,
    required this.servingSize,
    required this.servingUnit,
  });
  final String id;
  final String name;
  final String? barcode;
  final String? brand;
  final double calories;
  final double protein;
  final double carbohydrates;
  final double fat;
  final double servingSize;
  final String servingUnit;

  @override
  List<Object?> get props => [
        id,
        name,
        barcode,
        brand,
        calories,
        protein,
        carbohydrates,
        fat,
        servingSize,
        servingUnit,
      ];
}
