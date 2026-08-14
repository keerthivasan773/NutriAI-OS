import 'package:flutter/material.dart';
import '../../../../../core/design_system/tokens/app_colors.dart';
import '../../constants/auth_dimensions.dart';

class ProfileAvatar extends StatelessWidget {
  const ProfileAvatar({super.key, this.onTap});
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: AuthDimensions.avatarSize,
        height: AuthDimensions.avatarSize,
        decoration: BoxDecoration(
          color: AppColors.surfaceVariant,
          shape: BoxShape.circle,
          border: Border.all(color: AppColors.primary, width: 2),
        ),
        alignment: Alignment.center,
        child: const Icon(
          Icons.camera_alt_outlined,
          color: AppColors.textSecondary,
          size: 32,
        ),
      ),
    );
  }
}
