import 'package:flutter/material.dart';
import '../models/exercise_set_view_model.dart';

class ExerciseSetRow extends StatelessWidget {
  const ExerciseSetRow({super.key, required this.data});
  final ExerciseSetViewModel data;

  @override
  Widget build(BuildContext context) {
    const semanticLabel = 'Set ,  kilograms,  reps, .';
    return Semantics(
      label: semanticLabel,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 4.0),
        child: Row(
          children: [
            SizedBox(
              width: 32,
              child: Text('', style: Theme.of(context).textTheme.bodyMedium),
            ),
            Expanded(
              child: Text(' kg', style: Theme.of(context).textTheme.bodyMedium),
            ),
            Expanded(
              child: Text(
                ' reps',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ),
            Expanded(
              child: Text(
                'RPE -',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ),
            Icon(
              data.isCompleted ? Icons.check_circle : Icons.circle_outlined,
              color: data.isCompleted
                  ? Colors.green
                  : Theme.of(context).colorScheme.outline,
            ),
          ],
        ),
      ),
    );
  }
}
