import 'package:flutter/material.dart';
import '../models/food_view_model.dart';

class FoodListItem extends StatelessWidget {
  const FoodListItem({super.key, required this.food});
  final FoodViewModel food;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: EdgeInsets.zero,
      dense: true,
      title: Text(food.name),
      subtitle: Text(food.serving),
      trailing: Text('${food.calories.toInt()} kcal'),
    );
  }
}
