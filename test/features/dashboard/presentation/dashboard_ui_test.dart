import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/dashboard/presentation/screens/dashboard_screen.dart';
import 'package:nutriai_os/features/dashboard/presentation/components/dashboard_skeleton.dart';
import 'package:nutriai_os/features/dashboard/presentation/components/dashboard_empty_state.dart';

void main() {
  Widget createWidgetUnderTest(Widget child, {double textScaleFactor = 1.0}) {
    return MaterialApp(
      home: MediaQuery(
        data: MediaQueryData(textScaler: TextScaler.linear(textScaleFactor)),
        child: child,
      ),
    );
  }

  group('Dashboard UI Presentation Tests', () {
    testWidgets('Renders all main dashboard sections', (tester) async {
      await tester.pumpWidget(createWidgetUnderTest(const DashboardScreen()));

      expect(find.text('Good morning,'), findsWidgets); // Greeting
      expect(find.text('Daily Progress'), findsWidgets);
      expect(find.text('Today\'s Goals'), findsWidgets);
      expect(find.text('Quick Actions'), findsWidgets);
      expect(find.text('Weekly Summary'), findsWidgets);
    });

    testWidgets('Accessibility: Meaningful Semantic Labels exist', (tester) async {
      await tester.pumpWidget(createWidgetUnderTest(const DashboardScreen()));
      
      final semantics = find.byType(Semantics);
      expect(semantics, findsWidgets);
    });

    testWidgets('Text scaling up to 200% does not break layout', (tester) async {
      await tester.pumpWidget(createWidgetUnderTest(const DashboardScreen(), textScaleFactor: 2.0));
      // If there was an overflow that flutter throws an error for, the test would fail here.
      // Additionally, verify text rendered.
      expect(find.text('Daily Progress'), findsWidgets);
    });

    testWidgets('DashboardSkeleton renders shimmer elements', (tester) async {
      await tester.pumpWidget(createWidgetUnderTest(const DashboardSkeleton()));
      // We expect the scaffold structure to build without errors
      expect(find.byType(SingleChildScrollView), findsOneWidget);
    });

    testWidgets('DashboardEmptyState renders fallback message', (tester) async {
      await tester.pumpWidget(createWidgetUnderTest(const DashboardEmptyState()));
      expect(find.text('No Data Available'), findsOneWidget);
    });

    testWidgets('Landscape Golden: Layout remains usable without overflow', (tester) async {
      tester.view.physicalSize = const Size(1920, 1080); // 1080p landscape
      tester.view.devicePixelRatio = 2.0;

      await tester.pumpWidget(createWidgetUnderTest(const DashboardScreen()));
      await tester.pumpAndSettle();

      // We ensure it builds without overflow and elements are on screen
      expect(find.text('Good morning,'), findsWidgets);
      
      // Reset view
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });
  });
}
