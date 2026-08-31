import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../widgets/templates/auth_scaffold.dart';
import '../widgets/templates/auth_header.dart';
import '../widgets/templates/auth_form.dart';
import '../widgets/templates/auth_footer.dart';
import '../widgets/components/app_password_field.dart';
import '../../../../../core/design_system/widgets/app_text_field.dart';
import '../../../../../core/design_system/widgets/app_button.dart';
import '../constants/auth_strings.dart';
import '../providers/auth_providers.dart';

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  void _submit() async {
    final authState = ref.read(authControllerProvider);
    if (authState.maybeWhen(loading: () => true, orElse: () => false)) {
      return;
    }

    final name = _nameController.text.trim();
    final email = _emailController.text.trim();
    final password = _passwordController.text;

    if (name.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter your name')),
      );
      return;
    }

    if (email.isEmpty ||
        !RegExp(r'^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$').hasMatch(email)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter a valid email address')),
      );
      return;
    }

    if (password.isEmpty || password.length < 6) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Password must be at least 6 characters')),
      );
      return;
    }

    final success = await ref
        .read(authControllerProvider.notifier)
        .register(email, password, name);

    if (success && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Account created successfully. Please log in.'),
        ),
      );
      context.go('/login');
    }
  }

  @override
  Widget build(BuildContext context) {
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
          title: AuthStrings.register,
          subtitle: 'Create your new account',
          showLogo: true,
        ),
        fields: [
          AppTextField(
            controller: _nameController,
            label: AuthStrings.nameLabel,
            hint: AuthStrings.nameHint,
            state: buttonState == ButtonState.error
                ? ButtonState.error
                : ButtonState.idle,
          ),
          AppTextField(
            controller: _emailController,
            label: AuthStrings.emailLabel,
            hint: AuthStrings.emailHint,
            keyboardType: TextInputType.emailAddress,
            state: buttonState == ButtonState.error
                ? ButtonState.error
                : ButtonState.idle,
          ),
          AppPasswordField(
            controller: _passwordController,
            label: AuthStrings.passwordLabel,
            hint: AuthStrings.passwordHint,
            state: buttonState == ButtonState.error
                ? ButtonState.error
                : ButtonState.idle,
            errorText: errorMessage,
          ),
        ],
        submitButton: AppButton(
          text: AuthStrings.register,
          state: buttonState,
          onPressed: _submit,
        ),
        footer: AuthFooter(
          text: 'Already have an account?',
          actionText: AuthStrings.login,
          onActionTap: () => context.go('/login'),
        ),
      ),
    );
  }
}
