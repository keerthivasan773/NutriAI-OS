import 'package:flutter/material.dart';
import '../../models/streak_view_model.dart';
import 'analytics_card.dart';

class StreakCard extends StatelessWidget {
  const StreakCard({super.key, required this.model});
  final StreakViewModel model;
  @override
  Widget build(BuildContext context) {
    return AnalyticsCard(
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          Column(
            children: [
              Text(
                '${model.currentStreak}',
                style: Theme.of(context).textTheme.headlineMedium,
              ),
              const Text('Current'),
            ],
          ),
          Column(
            children: [
              Text(
                '${model.bestStreak}',
                style: Theme.of(context).textTheme.headlineMedium,
              ),
              const Text('Best'),
            ],
          ),
        ],
      ),
    );
  }
}
