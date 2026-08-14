import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../widgets/templates/auth_scaffold.dart';
import '../widgets/templates/auth_header.dart';
import '../widgets/templates/auth_form.dart';
import '../widgets/components/profile_avatar.dart';
import '../widgets/components/progress_header.dart';
import '../../../../../core/design_system/widgets/app_text_field.dart';
import '../../../../../core/design_system/widgets/app_button.dart';
import '../constants/auth_strings.dart';
import '../providers/auth_ui_preview_provider.dart';

class CompleteProfileScreen extends ConsumerWidget {
  const CompleteProfileScreen({super.key});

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
        header: const Column(
          children: [
            ProgressHeader(currentStep: 1, totalSteps: 3),
            SizedBox(height: 24),
            AuthHeader(
              title: AuthStrings.completeProfileTitle,
              subtitle: AuthStrings.completeProfileSubtitle,
              showLogo: false,
            ),
          ],
        ),
        fields: const [
          Center(child: ProfileAvatar()),
          SizedBox(height: 16),
          AppTextField(
            label: 'Age',
            hint: 'e.g. 25',
            keyboardType: TextInputType.number,
          ),
          AppTextField(label: 'Gender', hint: 'Select your gender'),
        ],
        submitButton: AppButton(
          text: AuthStrings.continueText,
          state: buttonState,
          onPressed: () {
            ref
                .read(authUiPreviewProvider.notifier)
                .simulateAction(success: true);
          },
        ),
      ),
    );
  }
}
