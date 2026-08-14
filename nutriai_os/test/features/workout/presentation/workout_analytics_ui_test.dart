import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/workout/presentation/screens/workout_analytics_screen.dart';
import 'package:nutriai_os/features/workout/presentation/components/analytics/analytics_overview.dart';
import 'package:nutriai_os/features/workout/presentation/components/analytics/volume_trend_card.dart';

void main() {
  testWidgets(
    'WorkoutAnalyticsScreen renders all sections without overflowing',
    (WidgetTester tester) async {
      await tester.pumpWidget(
        const MaterialApp(home: WorkoutAnalyticsScreen()),
      );
      await tester.pump(const Duration(milliseconds: 500));

      expect(find.text('Workout Analytics'), findsOneWidget);
      expect(find.byType(AnalyticsOverview), findsOneWidget);
      expect(find.byType(VolumeTrendCard), findsOneWidget);
    },
  );
}
