import 'food_view_model.dart';
import 'meal_view_model.dart';
import 'nutrition_goal_view_model.dart';
import 'nutrition_summary_view_model.dart';
import 'water_view_model.dart';
import 'daily_nutrition_view_model.dart';

class NutritionDummyData {
  static const summary = NutritionSummaryViewModel(
    caloriesConsumed: 1850,
    proteinConsumed: 120,
    carbsConsumed: 200,
    fatConsumed: 60,
    fiberConsumed: 25,
  );

  static const goals = NutritionGoalViewModel(
    calories: 2500,
    protein: 150,
    carbs: 300,
    fat: 80,
    fiber: 30,
  );

  static const water = WaterViewModel(consumedLiters: 1.5, goalLiters: 2.5);

  static const meals = [
    MealViewModel(
      mealType: 'Breakfast',
      totalCalories: 450,
      foods: [
        FoodViewModel(name: 'Oatmeal', calories: 150, serving: '1 cup'),
        FoodViewModel(name: 'Banana', calories: 105, serving: '1 medium'),
        FoodViewModel(name: 'Protein Shake', calories: 195, serving: '1 scoop'),
      ],
    ),
    MealViewModel(
      mealType: 'Lunch',
      totalCalories: 600,
      foods: [
        FoodViewModel(
          name: 'Grilled Chicken Breast',
          calories: 250,
          serving: '200g',
        ),
        FoodViewModel(name: 'Brown Rice', calories: 215, serving: '1 cup'),
        FoodViewModel(name: 'Broccoli', calories: 135, serving: '1 cup'),
      ],
    ),
    MealViewModel(mealType: 'Dinner', totalCalories: 0, foods: []),
    MealViewModel(
      mealType: 'Snacks',
      totalCalories: 200,
      foods: [
        FoodViewModel(name: 'Almonds', calories: 200, serving: '1 handful'),
      ],
    ),
  ];

  static const dailyNutrition = DailyNutritionViewModel(
    summary: summary,
    goals: goals,
    meals: meals,
    water: water,
  );
}
