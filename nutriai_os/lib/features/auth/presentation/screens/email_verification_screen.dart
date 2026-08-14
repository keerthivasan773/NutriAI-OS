import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../widgets/templates/auth_scaffold.dart';
import '../widgets/templates/auth_header.dart';
import '../widgets/templates/auth_form.dart';
import '../../../../../core/design_system/widgets/app_button.dart';
import '../constants/auth_strings.dart';
import '../providers/auth_ui_preview_provider.dart';

class EmailVerificationScreen extends ConsumerWidget {
  const EmailVerificationScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final previewState = ref.watch(authUiPreviewProvider);

    ButtonState buttonState = ButtonState.idle;
    if (previewState == AuthPreviewState.loading) {
      buttonState = ButtonState.loading;
    }
    if (previewState == AuthPreviewState.success) {
      buttonState = ButtonState.success;
    }

    return AuthScaffold(
      child: AuthForm(
        header: const AuthHeader(
          title: AuthStrings.emailVerificationTitle,
          subtitle: AuthStrings.emailVerificationSubtitle,
          showLogo: true,
        ),
        fields: const [],
        submitButton: AppButton(
          text: AuthStrings.resendEmail,
          state: buttonState,
          onPressed: () {
            ref
                .read(authUiPreviewProvider.notifier)
                .simulateAction(success: true);
          },
        ),
        footer: TextButton(
          onPressed: () => context.go('/login'),
          child: const Text('Back to Login'),
        ),
      ),
    );
  }
}
