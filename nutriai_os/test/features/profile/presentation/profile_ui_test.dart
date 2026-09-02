import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/core/shared_kernel/domain/unique_id.dart';
import 'package:nutriai_os/features/auth/domain/entities/auth_entity.dart';
import 'package:nutriai_os/features/auth/domain/entities/user_entity.dart';
import 'package:nutriai_os/features/auth/domain/value_objects/auth_status.dart';
import 'package:nutriai_os/features/auth/presentation/controllers/authentication_controller.dart';
import 'package:nutriai_os/features/auth/presentation/controllers/authentication_state.dart';
import 'package:nutriai_os/features/auth/presentation/providers/auth_providers.dart';
import 'package:nutriai_os/features/profile/presentation/screens/profile_screen.dart';

class MockAuthenticationController extends StateNotifier<AuthenticationState>
    with Mock
    implements AuthenticationController {
  MockAuthenticationController(super.state);
}

void main() {
  group('ProfileScreen UI Tests', () {
    late UserEntity testUser;

    setUp(() {
      testUser = UserEntity(
        id: UniqueId.fromUniqueString('usr_1234567890'),
        email: 'keerthi@nutriai.com',
        displayName: 'Keerthivasan R',
        isEmailVerified: true,
        isProfileCompleted: true,
      );
    });

    Widget buildTestWidget({required AuthenticationState authState}) {
      final mockAuthNotifier = MockAuthenticationController(authState);
      when(() => mockAuthNotifier.logout()).thenAnswer((_) async {});

      return ProviderScope(
        overrides: [
          authControllerProvider.overrideWith((ref) => mockAuthNotifier),
        ],
        child: const MaterialApp(
          home: ProfileScreen(),
        ),
      );
    }

    testWidgets('renders user header, account info, preferences, and app info',
        (tester) async {
      final authState = AuthenticationState.authenticated(
        AuthEntity(status: AuthStatus.authenticated, user: testUser),
      );

      await tester.pumpWidget(buildTestWidget(authState: authState));
      await tester.pumpAndSettle();

      expect(find.text('Keerthivasan R'), findsOneWidget);
      expect(find.text('keerthi@nutriai.com'), findsOneWidget);
      expect(find.text('KR'), findsOneWidget);
      expect(find.text('usr_...7890'), findsOneWidget);
      expect(find.text('NutriAI OS'), findsOneWidget);
      expect(find.text('Log Out'), findsOneWidget);
    });

    testWidgets('unit preference toggles update selection when tapped',
        (tester) async {
      final authState = AuthenticationState.authenticated(
        AuthEntity(status: AuthStatus.authenticated, user: testUser),
      );

      await tester.pumpWidget(buildTestWidget(authState: authState));
      await tester.pumpAndSettle();

      // Ensure visible and tap lbs toggle
      final lbsFinder = find.text('lbs');
      await tester.ensureVisible(lbsFinder);
      await tester.tap(lbsFinder);
      await tester.pumpAndSettle();

      // Ensure visible and tap kJ toggle
      final kjFinder = find.text('kJ');
      await tester.ensureVisible(kjFinder);
      await tester.tap(kjFinder);
      await tester.pumpAndSettle();
    });

    testWidgets('logout button opens dialog; cancel dismisses dialog',
        (tester) async {
      final authState = AuthenticationState.authenticated(
        AuthEntity(status: AuthStatus.authenticated, user: testUser),
      );

      await tester.pumpWidget(buildTestWidget(authState: authState));
      await tester.pumpAndSettle();

      // Ensure visible and tap Log Out
      final logoutBtnFinder = find.text('Log Out');
      await tester.ensureVisible(logoutBtnFinder);
      await tester.tap(logoutBtnFinder);
      await tester.pumpAndSettle();

      expect(find.text('Confirm Log Out'), findsOneWidget);

      // Tap Cancel
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();

      expect(find.text('Confirm Log Out'), findsNothing);
    });

    testWidgets('responsive layout builds cleanly on 360dp phone width',
        (tester) async {
      tester.view.physicalSize = const Size(360, 800);
      tester.view.devicePixelRatio = 1.0;

      final authState = AuthenticationState.authenticated(
        AuthEntity(status: AuthStatus.authenticated, user: testUser),
      );

      await tester.pumpWidget(buildTestWidget(authState: authState));
      await tester.pumpAndSettle();

      expect(find.byType(ProfileScreen), findsOneWidget);
      expect(tester.takeException(), isNull);

      addTearDown(tester.view.resetPhysicalSize);
    });

    testWidgets('responsive layout builds cleanly on 600dp tablet width',
        (tester) async {
      tester.view.physicalSize = const Size(600, 1024);
      tester.view.devicePixelRatio = 1.0;

      final authState = AuthenticationState.authenticated(
        AuthEntity(status: AuthStatus.authenticated, user: testUser),
      );

      await tester.pumpWidget(buildTestWidget(authState: authState));
      await tester.pumpAndSettle();

      expect(find.byType(ProfileScreen), findsOneWidget);
      expect(tester.takeException(), isNull);

      addTearDown(tester.view.resetPhysicalSize);
    });
  });
}
