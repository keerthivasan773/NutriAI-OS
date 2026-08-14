import 'package:flutter/material.dart';
import '../../../../../core/design_system/widgets/app_outlined_button.dart';
import '../../../../../core/design_system/widgets/divider_text.dart';
import '../../constants/auth_strings.dart';

class SocialLoginSection extends StatelessWidget {
  const SocialLoginSection({
    super.key,
    required this.onGoogleTap,
    required this.onAppleTap,
  });
  final VoidCallback onGoogleTap;
  final VoidCallback onAppleTap;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const DividerText(text: AuthStrings.orContinueWith),
        const SizedBox(height: 24),
        Row(
          children: [
            Expanded(
              child: AppOutlinedButton(
                text: AuthStrings.google,
                onPressed: onGoogleTap,
                iconWidget: const Icon(Icons.g_mobiledata, size: 24),
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: AppOutlinedButton(
                text: AuthStrings.apple,
                onPressed: onAppleTap,
                iconWidget: const Icon(Icons.apple, size: 24),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
