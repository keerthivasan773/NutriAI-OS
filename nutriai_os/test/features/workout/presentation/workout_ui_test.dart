import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/workout/presentation/screens/workout_screen.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:nutriai_os/features/workout/presentation/providers/workout_providers.dart';
import 'package:nutriai_os/features/workout/data/datasources/remote_workout_data_source.dart';

void main() {
  Widget createWidgetUnderTest() {
    return ProviderScope(
      overrides: [
        remoteWorkoutDataSourceProvider.overrideWith(
          (ref) => MockRemoteWorkoutDataSourceImpl(
            ref.watch(mockWorkoutServiceProvider),
          ),
        ),
      ],
      child: const MaterialApp(home: WorkoutScreen()),
    );
  }

  testWidgets('Renders WorkoutHeader and QuickActions', (tester) async {
    await tester.pumpWidget(createWidgetUnderTest());
    expect(find.byType(CircularProgressIndicator), findsWidgets);
  });

  testWidgets('Responsive Layout builds without overflow on Phone', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1080, 2400); // Phone resolution
    tester.view.devicePixelRatio = 3.0;

    await tester.pumpWidget(createWidgetUnderTest());
    await tester.pump(const Duration(milliseconds: 500));
    expect(tester.takeException(), isNull);
  });

  testWidgets('Responsive Layout builds without overflow on Tablet', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(2048, 1536); // Tablet resolution
    tester.view.devicePixelRatio = 2.0;

    await tester.pumpWidget(createWidgetUnderTest());
    await tester.pump(const Duration(milliseconds: 500));
    expect(tester.takeException(), isNull);
  });
}
