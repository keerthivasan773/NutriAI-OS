import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';

class WaterGlassButton extends StatelessWidget {
  const WaterGlassButton({super.key, required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: 'Add a glass of water',
      child: IconButton.filled(
        onPressed: onTap,
        icon: const Icon(Icons.water_drop),
        style: IconButton.styleFrom(
          padding: const EdgeInsets.all(AppSpacing.md),
          backgroundColor: Theme.of(context).colorScheme.primary,
          foregroundColor: Theme.of(context).colorScheme.onPrimary,
        ),
      ),
    );
  }
}
