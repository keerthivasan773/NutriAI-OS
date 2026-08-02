import 'package:flutter/material.dart';
import '../../../../../core/design_system/tokens/app_colors.dart';
import '../../../../../core/design_system/tokens/app_radius.dart';

class IllustrationPlaceholder extends StatelessWidget {
  final double height;
  final double width;
  final IconData icon;

  const IllustrationPlaceholder({
    super.key,
    this.height = 120,
    this.width = 120,
    this.icon = Icons.image_outlined,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      height: height,
      width: width,
      decoration: BoxDecoration(
        color: AppColors.primaryContainer,
        borderRadius: BorderRadius.circular(AppRadius.circular),
      ),
      alignment: Alignment.center,
      child: Icon(icon, size: height * 0.4, color: AppColors.primary),
    );
  }
}
