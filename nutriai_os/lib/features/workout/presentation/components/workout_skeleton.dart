import 'package:flutter/material.dart';

class WorkoutSkeleton extends StatelessWidget {
  const WorkoutSkeleton({super.key});
  @override
  Widget build(BuildContext context) =>
      const Center(child: CircularProgressIndicator());
}

class WorkoutEmptyState extends StatelessWidget {
  const WorkoutEmptyState({super.key});
  @override
  Widget build(BuildContext context) =>
      const Center(child: Text('No workouts logged yet.'));
}

class WorkoutErrorState extends StatelessWidget {
  const WorkoutErrorState({super.key});
  @override
  Widget build(BuildContext context) =>
      const Center(child: Text('Failed to load workout data.'));
}
