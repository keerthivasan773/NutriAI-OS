import 'package:flutter/material.dart';
import '../../../../core/design_system/widgets/app_card.dart';
import '../../../../core/design_system/tokens/app_colors.dart';
import '../../../../core/design_system/tokens/app_typography.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../../../../core/design_system/tokens/app_radius.dart';
import '../constants/profile_strings.dart';

class AccountInfoCard extends StatelessWidget {
  const AccountInfoCard({
    super.key,
    required this.maskedUserId,
    required this.accountStatus,
    required this.isEmailVerified,
  });

  final String maskedUserId;
  final String accountStatus;
  final bool isEmailVerified;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildInfoRow(
            label: ProfileStrings.userIdLabel,
            valueChild: Text(
              maskedUserId,
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textPrimary,
                fontFamily: 'monospace',
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const Divider(height: AppSpacing.lg, color: AppColors.surfaceVariant),
          _buildInfoRow(
            label: ProfileStrings.statusLabel,
            valueChild: _buildStatusBadge(
              text: accountStatus,
              color: AppColors.success,
            ),
          ),
          const Divider(height: AppSpacing.lg, color: AppColors.surfaceVariant),
          _buildInfoRow(
            label: ProfileStrings.verificationLabel,
            valueChild: _buildStatusBadge(
              text: isEmailVerified
                  ? ProfileStrings.verifiedStatus
                  : ProfileStrings.unverifiedStatus,
              color: isEmailVerified ? AppColors.success : AppColors.warning,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInfoRow({
    required String label,
    required Widget valueChild,
  }) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Flexible(
          child: Text(
            label,
            style: AppTypography.bodyMedium.copyWith(
              color: AppColors.textSecondary,
            ),
          ),
        ),
        const SizedBox(width: AppSpacing.sm),
        Flexible(child: valueChild),
      ],
    );
  }

  Widget _buildStatusBadge({
    required String text,
    required Color color,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(AppRadius.sm),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Text(
        text,
        style: AppTypography.labelSmall.copyWith(
          color: color,
          fontWeight: FontWeight.bold,
        ),
      ),
    );
  }
}
