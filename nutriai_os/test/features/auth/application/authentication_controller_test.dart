import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/core/shared_kernel/domain/either.dart';
import 'package:nutriai_os/features/auth/presentation/controllers/authentication_controller.dart';
import 'package:nutriai_os/features/auth/presentation/controllers/authentication_state.dart';
import 'package:nutriai_os/features/auth/application/usecases/login_usecase.dart';
import 'package:nutriai_os/features/auth/application/usecases/register_usecase.dart';
import 'package:nutriai_os/features/auth/application/coordinators/session_coordinator.dart';
import 'package:nutriai_os/features/auth/domain/entities/auth_entity.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';
import 'package:nutriai_os/features/auth/domain/entities/user_entity.dart';
import 'package:nutriai_os/core/shared_kernel/domain/unique_id.dart';

class MockLoginUseCase extends Mock implements LoginUseCase {}

class MockRegisterUseCase extends Mock implements RegisterUseCase {}

class MockSessionCoordinator extends Mock implements SessionCoordinator {}

void main() {
  late AuthenticationController controller;
  late MockLoginUseCase mockLoginUseCase;
  late MockRegisterUseCase mockRegisterUseCase;
  late MockSessionCoordinator mockSessionCoordinator;

  final tAuthEntity = AuthEntity(
    user: UserEntity(
      id: UniqueId.fromUniqueString('1'),
      email: 'test@test.com',
      displayName: 'Test',
      isEmailVerified: true,
      isProfileCompleted: true,
    ),
  );

  setUpAll(() {
    registerFallbackValue(const LoginParams(email: '', password: ''));
  });

  setUp(() {
    mockLoginUseCase = MockLoginUseCase();
    mockRegisterUseCase = MockRegisterUseCase();
    mockSessionCoordinator = MockSessionCoordinator();

    when(
      () => mockSessionCoordinator.restoreOrRefresh(),
    ).thenAnswer((_) async => null);

    controller = AuthenticationController(
      loginUseCase: mockLoginUseCase,
      registerUseCase: mockRegisterUseCase,
      sessionCoordinator: mockSessionCoordinator,
    );
  });

  group('AuthenticationController', () {
    test(
      'initial state should be unauthenticated after failed restore',
      () async {
        await Future.delayed(Duration.zero); // Wait for async init
        expect(
          controller.state,
          equals(const AuthenticationState.unauthenticated()),
        );
      },
    );

    test('login emits [Loading, Authenticated] on success', () async {
      when(
        () => mockLoginUseCase(any()),
      ).thenAnswer((_) async => Right<AppException, AuthEntity>(tAuthEntity));

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          const AuthenticationState.loading(),
          AuthenticationState.authenticated(tAuthEntity),
        ]),
      );

      await controller.login('test@test.com', 'password123');
      await future;
    });

    test('login emits [Loading, Error] on failure', () async {
      const tException = ServerException('Invalid credentials');
      when(
        () => mockLoginUseCase(any()),
      ).thenAnswer(
        (_) async => const Left<AppException, AuthEntity>(tException),
      );

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          const AuthenticationState.loading(),
          const AuthenticationState.error(tException),
        ]),
      );

      await controller.login('test@test.com', 'wrong');
      await future;
    });

    test('register emits [Loading, Unauthenticated] on success', () async {
      registerFallbackValue(
        const RegisterParams(email: '', password: '', name: ''),
      );
      when(
        () => mockRegisterUseCase(any()),
      ).thenAnswer((_) async => Right<AppException, AuthEntity>(tAuthEntity));

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          const AuthenticationState.loading(),
          const AuthenticationState.unauthenticated(),
        ]),
      );

      final success = await controller.register(
        'test@test.com',
        'password123',
        'Test User',
      );
      expect(success, isTrue);
      await future;
    });
  });
}
