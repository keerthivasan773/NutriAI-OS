import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/health/domain/entities/health_activity.dart';
import 'package:nutriai_os/features/health/presentation/widgets/health_summary_card.dart';

void main() {
  group('HealthSummaryCard Widget Tests', () {
    testWidgets('renders metric tiles and zero data text when permission is granted', (tester) async {
      final summary = HealthActivitySummary(
        date: DateTime.now(),
        steps: 0,
        activeCalories: 0.0,
        source: 'Health Connect',
        permissionStatus: HealthPermissionStatus.granted,
        platformType: HealthPlatformType.androidHealthConnect,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: HealthSummaryCard(
              summary: summary,
              onRequestPermission: () {},
            ),
          ),
        ),
      );

      expect(find.text('Daily Health & Activity'), findsOneWidget);
      expect(find.text('Steps'), findsOneWidget);
      expect(find.text('0'), findsOneWidget);
      expect(find.text('Active Energy'), findsOneWidget);
      expect(find.text('0.0'), findsOneWidget);
      expect(find.text('No activity recorded today'), findsOneWidget);
      expect(find.text('Connect Health Permissions'), findsNothing);
    });

    testWidgets('renders permission connect button when permission is denied', (tester) async {
      var requested = false;
      final summary = HealthActivitySummary(
        date: DateTime.now(),
        steps: 0,
        activeCalories: 0.0,
        source: 'Health Connect',
        permissionStatus: HealthPermissionStatus.denied,
        platformType: HealthPlatformType.androidHealthConnect,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: HealthSummaryCard(
              summary: summary,
              onRequestPermission: () {
                requested = true;
              },
            ),
          ),
        ),
      );

      expect(find.text('Health permissions were denied. Connect Google Health Connect or Apple HealthKit to read steps and active calories.'), findsOneWidget);
      expect(find.text('Connect Health Permissions'), findsOneWidget);

      await tester.tap(find.text('Connect Health Permissions'));
      expect(requested, isTrue);
    });

    testWidgets('renders unsupported banner when platform is unsupported', (tester) async {
      final summary = HealthActivitySummary(
        date: DateTime.now(),
        steps: 0,
        activeCalories: 0.0,
        source: 'Unsupported',
        permissionStatus: HealthPermissionStatus.unsupported,
        platformType: HealthPlatformType.unsupported,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: HealthSummaryCard(
              summary: summary,
              onRequestPermission: () {},
            ),
          ),
        ),
      );

      expect(find.text('Health services are not supported on this device.'), findsOneWidget);
      expect(find.text('Connect Health Permissions'), findsNothing);
    });
  });
}
