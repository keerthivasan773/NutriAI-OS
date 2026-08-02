import 'package:flutter/material.dart';

/// Standardized loading indicator (Progress Ring) for NutriAI OS.
class LoadingIndicator extends StatelessWidget {
  const LoadingIndicator({super.key});

  @override
  Widget build(BuildContext context) {
    return const Center(
      child: CircularProgressIndicator(),
    );
  }
}
