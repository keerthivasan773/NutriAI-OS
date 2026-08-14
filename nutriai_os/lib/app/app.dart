import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../core/design_system/themes/app_theme.dart';
import '../core/shared_kernel/app_router.dart';

/// The root application widget for NutriAI OS.
class NutriAIApp extends ConsumerWidget {
  const NutriAIApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);

    return MaterialApp.router(
      title: 'NutriAI OS',
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: ThemeMode.system,
      routerConfig: router,
      // TODO: Add localizationsDelegates and supportedLocales
    );
  }
}
