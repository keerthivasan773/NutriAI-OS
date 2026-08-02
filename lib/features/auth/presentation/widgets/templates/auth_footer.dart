import 'package:flutter/material.dart';
import '../../../../../core/design_system/tokens/app_typography.dart';
import '../../../../../core/design_system/tokens/app_colors.dart';

class AuthFooter extends StatelessWidget {
  final String text;
  final String actionText;
  final VoidCallback onActionTap;

  const AuthFooter({
    super.key,
    required this.text,
    required this.actionText,
    required this.onActionTap,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Text(text, style: AppTypography.bodyMedium.copyWith(color: AppColors.textSecondary)),
        const SizedBox(width: 4),
        GestureDetector(
          onTap: onActionTap,
          child: Text(
            actionText,
            style: AppTypography.labelLarge.copyWith(color: AppColors.primary),
          ),
        )
      ],
    );
  }
}
