import 'package:flutter/material.dart';
import '../models/meal_view_model.dart';
import 'meal_card.dart';

class MealSection extends StatelessWidget {
  const MealSection({super.key, required this.meal});
  final MealViewModel meal;

  @override
  Widget build(BuildContext context) {
    return MealCard(meal: meal);
  }
}
