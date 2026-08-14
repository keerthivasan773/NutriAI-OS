import 'package:flutter/material.dart';
import '../../../../../core/design_system/widgets/section_title.dart';
import '../components/illustration_placeholder.dart';
import '../../constants/auth_dimensions.dart';

class AuthHeader extends StatelessWidget {
  const AuthHeader({
    super.key,
    required this.title,
    required this.subtitle,
    this.showLogo = true,
  });
  final String title;
  final String subtitle;
  final bool showLogo;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.center,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (showLogo) ...[
          const IllustrationPlaceholder(
            height: AuthDimensions.logoSizeSmall,
            width: AuthDimensions.logoSizeSmall,
            icon: Icons.health_and_safety,
          ),
          const SizedBox(height: 24),
        ],
        SectionTitle(title: title, subtitle: subtitle),
      ],
    );
  }
}
