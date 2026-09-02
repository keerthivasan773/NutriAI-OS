import 'package:flutter_test/flutter_test.dart';
import 'package:dio/dio.dart';
import 'package:nutriai_os/core/shared_kernel/domain/either.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';
import 'package:nutriai_os/core/shared_kernel/network/network_info.dart';
import 'package:nutriai_os/core/shared_kernel/logging/logger_service.dart';
import 'package:nutriai_os/features/auth/data/datasources/local_authentication_data_source.dart';
import 'package:nutriai_os/features/auth/data/datasources/remote_authentication_data_source.dart';
import 'package:nutriai_os/features/auth/data/dtos/responses/auth_response_dto.dart';
import 'package:nutriai_os/features/auth/data/mappers/auth_mapper.dart';
import 'package:nutriai_os/features/auth/data/repositories/authentication_repository_impl.dart';
import 'package:nutriai_os/features/auth/domain/entities/auth_entity.dart';
import 'package:nutriai_os/features/auth/domain/entities/session_entity.dart';
import 'package:nutriai_os/features/auth/domain/entities/user_entity.dart';
import 'package:nutriai_os/features/auth/domain/value_objects/auth_status.dart';
import 'package:nutriai_os/features/auth/domain/failures/auth_failures.dart';

class MockRemoteAuthDataSource implements RemoteAuthenticationDataSource {
  AuthEntity? loginResult;
  AuthEntity? registerResult;
  AuthEntity? refreshResult;
  Object? errorToThrow;
  String? lastRefreshTokenPassed;

  @override
  Future<AuthEntity> login(String email, String password) async {
    if (errorToThrow != null) throw errorToThrow!;
    return loginResult!;
  }

  @override
  Future<AuthEntity> register(String email, String password, String name) async {
    if (errorToThrow != null) throw errorToThrow!;
    return registerResult!;
  }

  @override
  Future<void> logout([String? refreshToken]) async {
    lastRefreshTokenPassed = refreshToken;
    if (errorToThrow != null) throw errorToThrow!;
  }

  @override
  Future<AuthEntity> refreshSession([String? refreshToken]) async {
    lastRefreshTokenPassed = refreshToken;
    if (errorToThrow != null) throw errorToThrow!;
    return refreshResult!;
  }

  @override
  Future<void> resetPassword(String email) async {}
  @override
  Future<void> verifyEmail(String code) async {}
  @override
  Future<AuthEntity> restoreSession() async => throw UnimplementedError();
}

class MockLocalAuthDataSource implements LocalAuthenticationDataSource {
  SessionEntity? savedSession;
  UserEntity? savedUser;

  @override
  Future<void> saveSession(SessionEntity session, {UserEntity? user}) async {
    savedSession = session;
    if (user != null) {
      savedUser = user;
    }
  }

  @override
  Future<SessionEntity?> getSession() async => savedSession;

  @override
  Future<UserEntity?> getUser() async => savedUser;

  @override
  Future<void> clearSession() async {
    savedSession = null;
    savedUser = null;
  }
}

class MockNetworkInfo implements NetworkInfo {
  bool isConnectedValue = true;
  @override
  Future<bool> get isConnected async => isConnectedValue;
}

class SilentLoggerService implements LoggerService {
  @override
  void v(dynamic message, [dynamic error, StackTrace? stackTrace]) {}
  @override
  void d(dynamic message, [dynamic error, StackTrace? stackTrace]) {}
  @override
  void e(dynamic message, [dynamic error, StackTrace? stackTrace]) {}
  @override
  void i(dynamic message, [dynamic error, StackTrace? stackTrace]) {}
  @override
  void w(dynamic message, [dynamic error, StackTrace? stackTrace]) {}
}

void main() {
  late AuthenticationRepositoryImpl repository;
  late MockRemoteAuthDataSource mockRemote;
  late MockLocalAuthDataSource mockLocal;
  late MockNetworkInfo mockNetwork;

  setUp(() {
    mockRemote = MockRemoteAuthDataSource();
    mockLocal = MockLocalAuthDataSource();
    mockNetwork = MockNetworkInfo();
    repository = AuthenticationRepositoryImpl(
      remoteDataSource: mockRemote,
      localDataSource: mockLocal,
      networkInfo: mockNetwork,
      logger: SilentLoggerService(),
    );
  });

  group('AuthenticationRepositoryImpl Hardening Tests', () {
    final sampleEnvelopeJson = {
      'data': {
        'accessToken': 'mock_access_token_123',
        'refreshToken': 'mock_refresh_token_456',
        'user': {
          'id': 'usr_test_789',
          'email': 'user@example.com',
          'name': 'Test User',
        },
      },
    };

    final sampleAuthEntity = AuthMapper.toEntity(
      AuthResponseDto.fromJson(sampleEnvelopeJson),
    );

    test('login succeeds and persists tokens on HTTP 200', () async {
      mockRemote.loginResult = sampleAuthEntity;

      final result = await repository.login('user@example.com', 'password123');

      expect(result.isRight, isTrue);
      final entity = (result as Right<AppException, AuthEntity>).value;
      expect(entity.status, equals(AuthStatus.authenticated));
      expect(entity.user?.email, equals('user@example.com'));
      expect(mockLocal.savedSession?.accessToken, equals('mock_access_token_123'));
      expect(mockLocal.savedSession?.refreshToken, equals('mock_refresh_token_456'));
    });

    test(
      'register succeeds on HTTP 201 without persisting tokens until login',
      () async {
        mockRemote.registerResult = sampleAuthEntity;

        final result = await repository.register(
          'user@example.com',
          'password123',
          'Test User',
        );

        expect(result.isRight, isTrue);
        expect(mockLocal.savedSession, isNull);
      },
    );

    test('maps 401 Unauthorized to InvalidCredentialsFailure', () async {
      mockRemote.errorToThrow = DioException(
        requestOptions: RequestOptions(path: '/login'),
        response: Response(
          requestOptions: RequestOptions(path: '/login'),
          statusCode: 401,
          data: {
            'statusCode': 401,
            'error': {'code': 'UNAUTHORIZED', 'message': 'Invalid credentials'},
          },
        ),
      );

      final result = await repository.login('user@example.com', 'wrongpassword');

      expect(result.isLeft, isTrue);
      final failure = (result as Left<AppException, AuthEntity>).value;
      expect(failure, isA<InvalidCredentialsFailure>());
      expect(failure.message, equals('Invalid credentials'));
    });

    test('maps 409 Conflict to ServerException with backend message', () async {
      mockRemote.errorToThrow = DioException(
        requestOptions: RequestOptions(path: '/register'),
        response: Response(
          requestOptions: RequestOptions(path: '/register'),
          statusCode: 409,
          data: {
            'statusCode': 409,
            'error': {'code': 'CONFLICT', 'message': 'Email already in use'},
          },
        ),
      );

      final result =
          await repository.register('user@example.com', 'password123', 'Test User');

      expect(result.isLeft, isTrue);
      final failure = (result as Left<AppException, AuthEntity>).value;
      expect(failure.message, equals('Email already in use'));
    });

    test('maps network connection error safely', () async {
      mockNetwork.isConnectedValue = false;

      final result = await repository.login('user@example.com', 'password123');

      expect(result.isLeft, isTrue);
      final failure = (result as Left<AppException, AuthEntity>).value;
      expect(failure, isA<NetworkException>());
    });

    test('logout clears local tokens even if remote fails', () async {
      mockLocal.savedSession = sampleAuthEntity.session;
      mockRemote.errorToThrow = Exception('Network error');

      final result = await repository.logout();

      expect(result.isRight, isTrue);
      expect(mockLocal.savedSession, isNull);
    });

    test('refreshSession sends refreshToken and saves rotated session', () async {
      mockLocal.savedSession = sampleAuthEntity.session;
      mockRemote.refreshResult = sampleAuthEntity;

      final result = await repository.refreshSession();

      expect(result.isRight, isTrue);
      expect(mockRemote.lastRefreshTokenPassed, equals('mock_refresh_token_456'));
    });
  });
}
