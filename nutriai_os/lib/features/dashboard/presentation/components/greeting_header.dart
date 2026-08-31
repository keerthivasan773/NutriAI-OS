import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../models/greeting_view_model.dart';

class GreetingHeader extends StatelessWidget {
  const GreetingHeader({super.key, required this.viewModel});
  final GreetingViewModel viewModel;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.lg),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                viewModel.greeting,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
              ),
              Text(
                viewModel.userName,
                style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
              ),
            ],
          ),
          CircleAvatar(
            radius: 24,
            backgroundImage: viewModel.avatarUrl.isNotEmpty
                ? NetworkImage(viewModel.avatarUrl)
                : null,
            onBackgroundImageError: viewModel.avatarUrl.isNotEmpty
                ? (_, __) {}
                : null,
            child:
                viewModel.avatarUrl.isEmpty ? const Icon(Icons.person) : null,
          ),
        ],
      ),
    );
  }
}
