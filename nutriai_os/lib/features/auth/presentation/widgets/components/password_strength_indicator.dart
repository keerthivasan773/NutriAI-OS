import 'package:flutter/material.dart';
import '../../../../../core/design_system/tokens/app_colors.dart';
import '../../../../../core/design_system/tokens/app_typography.dart';
import '../../../../../core/design_system/tokens/app_spacing.dart';
import '../../../../../core/design_system/tokens/app_radius.dart';
import '../../../../../core/animation/fade_in.dart';

enum PasswordStrength { weak, fair, good, strong }

class PasswordStrengthIndicator extends StatelessWidget {
  const PasswordStrengthIndicator({
    super.key,
    required this.strength,
    this.isVisible = true,
  });
  final PasswordStrength strength;
  final bool isVisible;

  @override
  Widget build(BuildContext context) {
    if (!isVisible) return const SizedBox.shrink();

    Color getColor() {
      switch (strength) {
        case PasswordStrength.weak:
          return AppColors.error;
        case PasswordStrength.fair:
          return Colors.orange;
        case PasswordStrength.good:
          return Colors.lightGreen;
        case PasswordStrength.strong:
          return AppColors.success;
      }
    }

    String getLabel() {
      switch (strength) {
        case PasswordStrength.weak:
          return 'Weak';
        case PasswordStrength.fair:
          return 'Fair';
        case PasswordStrength.good:
          return 'Good';
        case PasswordStrength.strong:
          return 'Strong';
      }
    }

    int getLevel() {
      switch (strength) {
        case PasswordStrength.weak:
          return 1;
        case PasswordStrength.fair:
          return 2;
        case PasswordStrength.good:
          return 3;
        case PasswordStrength.strong:
          return 4;
      }
    }

    return FadeIn(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: List.generate(4, (index) {
              final active = index < getLevel();
              return Expanded(
                child: Container(
                  height: 4,
                  margin: EdgeInsets.only(right: index == 3 ? 0 : 4),
                  decoration: BoxDecoration(
                    color: active ? getColor() : AppColors.surfaceVariant,
                    borderRadius: BorderRadius.circular(AppRadius.circular),
                  ),
                ),
              );
            }),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            getLabel(),
            style: AppTypography.labelSmall.copyWith(color: getColor()),
          ),
        ],
      ),
    );
  }
}
