import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/nutrition/presentation/screens/nutrition_analytics_screen.dart';

void main() {
  Widget createWidgetUnderTest() {
    return const MaterialApp(home: NutritionAnalyticsScreen());
  }

  testWidgets('Renders Analytics Overview', (tester) async {
    await tester.pumpWidget(createWidgetUnderTest());
    expect(find.text('Weekly Score'), findsOneWidget);
    expect(find.text('Daily Trend'), findsOneWidget);
  });

  testWidgets('Responsive Layout builds without overflow on Phone', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1080, 2400); // Phone resolution
    tester.view.devicePixelRatio = 3.0;

    await tester.pumpWidget(createWidgetUnderTest());
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });

  testWidgets('Responsive Layout builds without overflow on Tablet', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(2048, 1536); // Tablet resolution
    tester.view.devicePixelRatio = 2.0;

    await tester.pumpWidget(createWidgetUnderTest());
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
