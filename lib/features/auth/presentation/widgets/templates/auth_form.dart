import 'package:flutter/material.dart';
import '../../../../../core/design_system/widgets/app_card.dart';

class AuthForm extends StatelessWidget {
  final Widget header;
  final List<Widget> fields;
  final Widget submitButton;
  final Widget? footer;

  const AuthForm({
    super.key,
    required this.header,
    required this.fields,
    required this.submitButton,
    this.footer,
  });

  @override
  Widget build(BuildContext context) {
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          header,
          const SizedBox(height: 32),
          ...fields.expand((field) => [field, const SizedBox(height: 16)]),
          const SizedBox(height: 16),
          submitButton,
          if (footer != null) ...[
            const SizedBox(height: 24),
            footer!,
          ]
        ],
      ),
    );
  }
}
