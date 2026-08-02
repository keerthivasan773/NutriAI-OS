import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/features/auth/presentation/screens/login_screen.dart';
import 'package:nutriai_os/features/auth/presentation/controllers/authentication_controller.dart';
import 'package:nutriai_os/features/auth/presentation/controllers/authentication_state.dart';
import 'package:nutriai_os/features/auth/presentation/providers/auth_providers.dart';

class MockAuthenticationController extends StateNotifier<AuthenticationState> implements AuthenticationController {
  MockAuthenticationController(super.state);
  
  @override
  Future<void> login(String email, String password) async {}
  @override
  Future<void> logout() async {}
  @override
  Future<void> register(String email, String password, String name) async {}
}

void main() {
  Widget createWidgetUnderTest(MockAuthenticationController mockController) {
    return ProviderScope(
      overrides: [
        authControllerProvider.overrideWith((ref) => mockController),
      ],
      child: const MaterialApp(
        home: LoginScreen(),
      ),
    );
  }

  group('LoginScreen Widget Tests', () {
    testWidgets('renders login form elements', (tester) async {
      final mockController = MockAuthenticationController(const AuthenticationState.unauthenticated());
      await tester.pumpWidget(createWidgetUnderTest(mockController));

      expect(find.text('Login'), findsWidgets);
      expect(find.text('Email'), findsOneWidget);
      expect(find.text('Password'), findsOneWidget);
    });

    testWidgets('shows loading state when controller is loading', (tester) async {
      final mockController = MockAuthenticationController(const AuthenticationState.loading());
      await tester.pumpWidget(createWidgetUnderTest(mockController));
      await tester.pump();

      // Assuming AppButton shows a CircularProgressIndicator when loading
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });
  });
}
