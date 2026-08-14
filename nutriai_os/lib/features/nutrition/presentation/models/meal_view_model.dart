import 'food_view_model.dart';

class MealViewModel {
  const MealViewModel({
    required this.mealType,
    required this.foods,
    required this.totalCalories,
  });
  final String mealType;
  final List<FoodViewModel> foods;
  final double totalCalories;
}
