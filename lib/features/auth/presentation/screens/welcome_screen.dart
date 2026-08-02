import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../../core/design_system/widgets/primary_scaffold.dart';
import '../../../../../core/design_system/widgets/app_button.dart';
import '../../../../../core/design_system/widgets/app_outlined_button.dart';
import '../widgets/templates/auth_header.dart';
import '../widgets/templates/social_login_section.dart';
import '../constants/auth_strings.dart';

class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return PrimaryScaffold(
      centerContent: true,
      body: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const AuthHeader(
            title: AuthStrings.welcomeTitle,
            subtitle: AuthStrings.welcomeSubtitle,
            showLogo: true,
          ),
          const SizedBox(height: 48),
          AppButton(
            text: AuthStrings.login,
            onPressed: () => context.go('/login'),
          ),
          const SizedBox(height: 16),
          AppOutlinedButton(
            text: AuthStrings.register,
            onPressed: () => context.go('/register'),
          ),
          const SizedBox(height: 48),
          SocialLoginSection(
            onGoogleTap: () {},
            onAppleTap: () {},
          ),
        ],
      ),
    );
  }
}
