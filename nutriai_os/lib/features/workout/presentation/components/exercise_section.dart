import 'package:flutter/material.dart';
import '../models/exercise_view_model.dart';
import 'exercise_card.dart';

class ExerciseSection extends StatelessWidget {
  const ExerciseSection({super.key, required this.exercises});
  final List<ExerciseViewModel> exercises;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: exercises.map((e) => ExerciseCard(data: e)).toList(),
    );
  }
}
