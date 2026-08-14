import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:nutriai_os/features/shell/routes/shell_routes.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nutriai_os/features/nutrition/presentation/providers/nutrition_providers.dart';
import 'package:nutriai_os/features/nutrition/data/datasources/remote_nutrition_data_source.dart';
import 'package:nutriai_os/features/workout/presentation/providers/workout_providers.dart';
import 'package:nutriai_os/features/workout/data/datasources/remote_workout_data_source.dart';

void main() {
  Widget createRouterApp(String initialLocation) {
    final router = GoRouter(
      initialLocation: initialLocation,
      routes: shellRoutes,
    );
    return ProviderScope(
      overrides: [
        remoteNutritionDataSourceProvider.overrideWith(
          (ref) => MockRemoteNutritionDataSourceImpl(
            ref.watch(mockNutritionServiceProvider),
          ),
        ),
        remoteWorkoutDataSourceProvider.overrideWith(
          (ref) => MockRemoteWorkoutDataSourceImpl(
            ref.watch(mockWorkoutServiceProvider),
          ),
        ),
      ],
      child: MaterialApp.router(routerConfig: router),
    );
  }

  group('Shell Routing Tests', () {
    testWidgets('Route restoration verifies independent stacks', (
      tester,
    ) async {
      await tester.pumpWidget(createRouterApp('/dashboard'));
      await tester.pump(const Duration(milliseconds: 500));
      await tester.pump();

      // Ensure we are on Dashboard
      expect(find.text('Dashboard'), findsWidgets);

      // Navigate to Workout
      final BuildContext context = tester.element(find.byType(Scaffold).first);
      context.go('/workout');
      await tester.pump(const Duration(milliseconds: 500));
      await tester.pump();

      // Ensure we are on Workout
      expect(find.text('Workout'), findsWidgets);

      // Push Workout Details
      // ignore: unawaited_futures
      context.push('/workout/details');
      await tester.pump(const Duration(milliseconds: 500));
      await tester.pump();

      // Ensure we are on Workout Details
      expect(find.text('Workout Details'), findsOneWidget);

      // Switch to Nutrition
      context.go('/nutrition');
      await tester.pump(const Duration(milliseconds: 500));
      await tester.pump();

      // Ensure we are on Nutrition
      expect(find.text('Nutrition'), findsWidgets);
      expect(find.text('Workout Details'), findsNothing);

      // Return to Workout
      context.go('/workout');
      await tester.pump(const Duration(milliseconds: 500));
      await tester.pump();

      // Workout Details is still visible, verifying state preservation
      expect(find.text('Workout Details'), findsOneWidget);
      await tester.pump(const Duration(seconds: 3));
    });

    testWidgets('Deep Link Navigation Test', (tester) async {
      // Launch directly to /nutrition
      await tester.pumpWidget(createRouterApp('/nutrition'));
      await tester.pump(const Duration(milliseconds: 500));
      await tester.pump();

      // Nutrition tab becomes active
      expect(find.text('Nutrition'), findsWidgets);

      // Bottom Navigation reflects the active tab (Nutrition is index 1)
      final navigationBar = tester.widget<NavigationBar>(
        find.byType(NavigationBar),
      );
      expect(navigationBar.selectedIndex, 1);
      await tester.pump(const Duration(seconds: 3));
    });
  });
}
