import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_colors.dart';
import '../../../../core/design_system/tokens/app_typography.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../../../../core/design_system/tokens/app_radius.dart';
import '../../../../core/design_system/widgets/app_button.dart';
import '../../../../core/design_system/widgets/app_outlined_button.dart';
import '../constants/profile_strings.dart';

class LogoutConfirmationDialog extends StatelessWidget {
  const LogoutConfirmationDialog({
    super.key,
    required this.onConfirm,
    required this.onCancel,
    this.isLoggingOut = false,
  });

  final VoidCallback onConfirm;
  final VoidCallback onCancel;
  final bool isLoggingOut;

  static Future<bool?> show(BuildContext context, {required VoidCallback onConfirm}) {
    return showDialog<bool>(
      context: context,
      barrierDismissible: true,
      builder: (dialogContext) => LogoutConfirmationDialog(
        onConfirm: () {
          Navigator.of(dialogContext).pop(true);
          onConfirm();
        },
        onCancel: () => Navigator.of(dialogContext).pop(false),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.lg),
      ),
      title: Row(
        children: [
          const Icon(
            Icons.logout_rounded,
            color: AppColors.error,
            size: 28,
          ),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Text(
              ProfileStrings.logoutDialogTitle,
              style: AppTypography.h3.copyWith(
                color: AppColors.textPrimary,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ],
      ),
      content: Text(
        ProfileStrings.logoutDialogMessage,
        style: AppTypography.bodyMedium.copyWith(
          color: AppColors.textSecondary,
        ),
      ),
      actionsPadding: const EdgeInsets.all(AppSpacing.md),
      actions: [
        Row(
          children: [
            Expanded(
              child: AppOutlinedButton(
                text: ProfileStrings.logoutDialogCancel,
                onPressed: isLoggingOut ? null : onCancel,
              ),
            ),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: AppButton(
                text: ProfileStrings.logoutDialogConfirm,
                state: isLoggingOut ? ButtonState.loading : ButtonState.idle,
                onPressed: isLoggingOut ? null : onConfirm,
              ),
            ),
          ],
        ),
      ],
    );
  }
}
