import 'package:flutter/material.dart';
import '../../../../../core/design_system/widgets/primary_scaffold.dart';

class AuthScaffold extends StatelessWidget {
  final Widget child;

  const AuthScaffold({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    // A wrapper around PrimaryScaffold specifically for Auth styling
    return PrimaryScaffold(
      centerContent: true,
      body: SingleChildScrollView(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 48.0),
          child: child,
        ),
      ),
    );
  }
}
