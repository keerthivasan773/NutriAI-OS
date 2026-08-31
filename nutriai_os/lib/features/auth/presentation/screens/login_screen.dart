import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../widgets/templates/auth_scaffold.dart';
import '../widgets/templates/auth_header.dart';
import '../widgets/templates/auth_form.dart';
import '../widgets/templates/auth_footer.dart';
import '../widgets/templates/social_login_section.dart';
import '../widgets/components/app_password_field.dart';
import '../../../../../core/design_system/widgets/app_text_field.dart';
import '../../../../../core/design_system/widgets/app_button.dart';
import '../constants/auth_strings.dart';
import '../providers/auth_providers.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _emailFocus = FocusNode();
  final _passwordFocus = FocusNode();

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _emailFocus.dispose();
    _passwordFocus.dispose();
    super.dispose();
  }

  void _submit() {
    final authState = ref.read(authControllerProvider);
    if (authState.maybeWhen(loading: () => true, orElse: () => false)) {
      return;
    }

    final email = _emailController.text.trim();
    final password = _passwordController.text;

    if (email.isEmpty ||
        !RegExp(r'^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$').hasMatch(email)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter a valid email address')),
      );
      return;
    }

    if (password.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter your password')),
      );
      return;
    }

    ref.read(authControllerProvider.notifier).login(email, password);
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(authControllerProvider, (previous, next) {
      next.maybeWhen(error: (_) => _passwordController.clear(), orElse: () {});
    });

    final authState = ref.watch(authControllerProvider);

    ButtonState buttonState = ButtonState.idle;
    String? errorMessage;

    authState.maybeWhen(
      loading: () => buttonState = ButtonState.loading,
      error: (e) {
        buttonState = ButtonState.error;
        errorMessage = e.message;
      },
      orElse: () {},
    );

    return AuthScaffold(
      child: AuthForm(
        header: const AuthHeader(
          title: AuthStrings.login,
          subtitle: 'Welcome back!',
          showLogo: true,
        ),
        fields: [
          AppTextField(
            controller: _emailController,
            focusNode: _emailFocus,
            onSubmitted: (_) => _passwordFocus.requestFocus(),
            label: AuthStrings.emailLabel,
            hint: AuthStrings.emailHint,
            keyboardType: TextInputType.emailAddress,
            state: buttonState == ButtonState.error
                ? ButtonState.error
                : ButtonState.idle,
          ),
          AppPasswordField(
            controller: _passwordController,
            focusNode: _passwordFocus,
            onSubmitted: (_) => _submit(),
            label: AuthStrings.passwordLabel,
            hint: AuthStrings.passwordHint,
            state: buttonState == ButtonState.error
                ? ButtonState.error
                : ButtonState.idle,
            errorText: errorMessage,
          ),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: () => context.push('/forgot-password'),
              child: const Text(AuthStrings.forgotPassword),
            ),
          ),
        ],
        submitButton: AppButton(
          text: AuthStrings.login,
          state: buttonState,
          onPressed: _submit,
        ),
        footer: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SocialLoginSection(
              onGoogleTap: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Google sign-in is not configured yet'),
                  ),
                );
              },
              onAppleTap: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Apple sign-in is not configured yet'),
                  ),
                );
              },
            ),
            const SizedBox(height: 32),
            AuthFooter(
              text: 'Don\'t have an account?',
              actionText: AuthStrings.register,
              onActionTap: () => context.push('/register'),
            ),
          ],
        ),
      ),
    );
  }
}
