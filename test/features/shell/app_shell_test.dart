import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:go_router/go_router.dart';
import 'package:nutriai_os/features/shell/presentation/screens/app_shell.dart';
import 'package:nutriai_os/features/shell/presentation/components/shell_bottom_navigation.dart';
import 'package:nutriai_os/features/shell/presentation/components/adaptive_app_bar.dart';

class MockNavigationShell extends Mock implements StatefulNavigationShell {}

void main() {
  late MockNavigationShell mockShell;

  setUp(() {
    mockShell = MockNavigationShell();
    when(() => mockShell.currentIndex).thenReturn(0);
  });

  Widget createWidgetUnderTest() {
    return MaterialApp(
      home: AppShell(navigationShell: mockShell),
    );
  }

  group('AppShell Widget Tests', () {
    testWidgets('renders ShellBottomNavigation and AdaptiveAppBar', (tester) async {
      await tester.pumpWidget(createWidgetUnderTest());

      expect(find.byType(ShellBottomNavigation), findsOneWidget);
      expect(find.byType(AdaptiveAppBar), findsOneWidget);
    });
  });
}
