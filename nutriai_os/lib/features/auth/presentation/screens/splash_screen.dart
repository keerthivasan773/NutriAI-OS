import 'package:flutter/material.dart';
import '../../../../../core/design_system/widgets/primary_scaffold.dart';
import '../widgets/components/illustration_placeholder.dart';
import '../constants/auth_dimensions.dart';
import '../../../../../core/animation/fade_in.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const PrimaryScaffold(
      centerContent: true,
      body: FadeIn(
        child: IllustrationPlaceholder(
          height: AuthDimensions.logoSizeLarge,
          width: AuthDimensions.logoSizeLarge,
          icon: Icons.health_and_safety,
        ),
      ),
    );
  }
}
