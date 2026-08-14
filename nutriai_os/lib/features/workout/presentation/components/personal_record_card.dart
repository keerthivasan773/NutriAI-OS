import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../constants/workout_dimensions.dart';
import '../constants/workout_strings.dart';
import '../models/personal_record_view_model.dart';
import '../constants/workout_icons.dart';

class PersonalRecordCard extends StatelessWidget {
  const PersonalRecordCard({super.key, required this.records});
  final List<PersonalRecordViewModel> records;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(WorkoutDimensions.cardRadius),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            WorkoutStrings.prs,
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: AppSpacing.md),
          ...records.map(
            (r) => ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(WorkoutIcons.pr, color: Colors.amber),
              title: Text(r.exercise),
              subtitle: const Text('/'),
              trailing: Text(
                r.record,
                style: Theme.of(
                  context,
                ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
