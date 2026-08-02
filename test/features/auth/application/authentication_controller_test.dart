import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:fpdart/fpdart.dart';
import 'package:nutriai_os/features/auth/presentation/controllers/authentication_controller.dart';
import 'package:nutriai_os/features/auth/presentation/controllers/authentication_state.dart';
import 'package:nutriai_os/features/auth/application/usecases/login_usecase.dart';
import 'package:nutriai_os/features/auth/application/usecases/register_usecase.dart';
import 'package:nutriai_os/features/auth/application/coordinators/session_coordinator.dart';
import 'package:nutriai_os/features/auth/domain/entities/auth_entity.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';

class MockLoginUseCase extends Mock implements LoginUseCase {}
class MockRegisterUseCase extends Mock implements RegisterUseCase {}
class MockSessionCoordinator extends Mock implements SessionCoordinator {}

void main() {
  late AuthenticationController controller;
  late MockLoginUseCase mockLoginUseCase;
  late MockRegisterUseCase mockRegisterUseCase;
  late MockSessionCoordinator mockSessionCoordinator;

  const tAuthEntity = AuthEntity(
    id: '1',
    email: 'test@test.com',
    name: 'Test',
    isVerified: true,
    isProfileComplete: true,
  );

  setUpAll(() {
    registerFallbackValue(const LoginParams(email: '', password: ''));
  });

  setUp(() {
    mockLoginUseCase = MockLoginUseCase();
    mockRegisterUseCase = MockRegisterUseCase();
    mockSessionCoordinator = MockSessionCoordinator();

    when(() => mockSessionCoordinator.restoreOrRefresh())
        .thenAnswer((_) async => null);

    controller = AuthenticationController(
      loginUseCase: mockLoginUseCase,
      registerUseCase: mockRegisterUseCase,
      sessionCoordinator: mockSessionCoordinator,
    );
  });

  group('AuthenticationController', () {
    test('initial state should be unauthenticated after failed restore', () async {
      await Future.delayed(Duration.zero); // Wait for async init
      expect(controller.state, equals(const AuthenticationState.unauthenticated()));
    });

    test('login emits [Loading, Authenticated] on success', () async {
      when(() => mockLoginUseCase(any()))
          .thenAnswer((_) async => right(tAuthEntity));

      expectLater(
        controller.stream,
        emitsInOrder([
          const AuthenticationState.loading(),
          const AuthenticationState.authenticated(tAuthEntity),
        ]),
      );

      await controller.login('test@test.com', 'password123');
    });

    test('login emits [Loading, Error] on failure', () async {
      const tException = AppException('Invalid credentials');
      when(() => mockLoginUseCase(any()))
          .thenAnswer((_) async => left(tException));

      expectLater(
        controller.stream,
        emitsInOrder([
          const AuthenticationState.loading(),
          const AuthenticationState.error(tException),
        ]),
      );

      await controller.login('test@test.com', 'wrong');
    });
  });
}
