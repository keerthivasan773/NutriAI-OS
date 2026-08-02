import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:nutriai_os/features/shell/routes/shell_routes.dart';

void main() {
  Widget createRouterApp(String initialLocation) {
    final router = GoRouter(
      initialLocation: initialLocation,
      routes: shellRoutes,
    );
    return MaterialApp.router(
      routerConfig: router,
    );
  }

  group('Shell Routing Tests', () {
    testWidgets('Route restoration verifies independent stacks', (tester) async {
      await tester.pumpWidget(createRouterApp('/dashboard'));
      await tester.pumpAndSettle();

      // Ensure we are on Dashboard
      expect(find.text('Dashboard'), findsWidgets);

      // Navigate to Workout
      final BuildContext context = tester.element(find.byType(MaterialApp));
      context.go('/workout');
      await tester.pumpAndSettle();

      // Ensure we are on Workout
      expect(find.text('Workout'), findsWidgets);

      // Push Workout Details
      context.push('/workout/details');
      await tester.pumpAndSettle();

      // Ensure we are on Workout Details
      expect(find.text('Workout Details'), findsOneWidget);

      // Switch to Nutrition
      context.go('/nutrition');
      await tester.pumpAndSettle();

      // Ensure we are on Nutrition
      expect(find.text('Nutrition'), findsWidgets);
      expect(find.text('Workout Details'), findsNothing);

      // Return to Workout
      context.go('/workout');
      await tester.pumpAndSettle();

      // Workout Details is still visible, verifying state preservation
      expect(find.text('Workout Details'), findsOneWidget);
    });

    testWidgets('Deep Link Navigation Test', (tester) async {
      // Launch directly to /nutrition
      await tester.pumpWidget(createRouterApp('/nutrition'));
      await tester.pumpAndSettle();

      // Nutrition tab becomes active
      expect(find.text('Nutrition'), findsWidgets);

      // Bottom Navigation reflects the active tab (Nutrition is index 1)
      final navigationBar = tester.widget<NavigationBar>(find.byType(NavigationBar));
      expect(navigationBar.selectedIndex, 1);
    });
  });
}
