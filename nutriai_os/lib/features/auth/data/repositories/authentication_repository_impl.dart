import 'package:dio/dio.dart';
import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/entities/auth_entity.dart';
import '../../domain/value_objects/auth_status.dart';
import '../../domain/failures/auth_failures.dart';
import '../../domain/repositories/authentication_repository.dart';
import '../datasources/local_authentication_data_source.dart';
import '../datasources/remote_authentication_data_source.dart';
import '../../../../core/shared_kernel/network/network_info.dart';
import '../../../../core/shared_kernel/logging/logger_service.dart';

/// Implementation of the AuthenticationRepository.
class AuthenticationRepositoryImpl implements AuthenticationRepository {
  AuthenticationRepositoryImpl({
    required RemoteAuthenticationDataSource remoteDataSource,
    required LocalAuthenticationDataSource localDataSource,
    required NetworkInfo networkInfo,
    required LoggerService logger,
  })  : _remoteDataSource = remoteDataSource,
        _localDataSource = localDataSource,
        _networkInfo = networkInfo,
        _logger = logger;
  final RemoteAuthenticationDataSource _remoteDataSource;
  final LocalAuthenticationDataSource _localDataSource;
  final NetworkInfo _networkInfo;
  final LoggerService _logger;

  AppException _mapError(Object error, String defaultMessage) {
    if (error is AppException) return error;

    if (error is DioException) {
      if (error.type == DioExceptionType.connectionTimeout ||
          error.type == DioExceptionType.sendTimeout ||
          error.type == DioExceptionType.receiveTimeout) {
        return const NetworkException('Connection timed out. Please try again.');
      }

      if (error.type == DioExceptionType.connectionError) {
        return const NetworkException(
          'Unable to connect to server. Please check your internet connection.',
        );
      }

      final response = error.response;
      if (response != null) {
        final statusCode = response.statusCode;
        final data = response.data;
        String? backendMsg;

        if (data is Map<String, dynamic>) {
          if (data.containsKey('error') &&
              data['error'] is Map<String, dynamic>) {
            backendMsg = data['error']['message']?.toString();
          } else if (data.containsKey('message')) {
            final msg = data['message'];
            if (msg is List && msg.isNotEmpty) {
              backendMsg = msg.first.toString();
            } else if (msg is String) {
              backendMsg = msg;
            }
          }
        }

        switch (statusCode) {
          case 400:
            return ServerException(backendMsg ?? 'Invalid request details.');
          case 401:
            return InvalidCredentialsFailure(
              backendMsg ?? 'Invalid email or password.',
            );
          case 409:
            return backendMsg != null
                ? ServerException(backendMsg)
                : const EmailAlreadyInUseFailure();
          case 429:
            return ServerException(
              backendMsg ?? 'Too many requests. Please try again later.',
            );
          case 500:
          case 502:
          case 503:
          case 504:
            return ServerException(
              backendMsg ??
                  'Server is temporarily unavailable. Please try again.',
            );
          default:
            return ServerException(backendMsg ?? defaultMessage);
        }
      }
    }

    return ServerException(defaultMessage);
  }

  @override
  Future<Either<AppException, AuthEntity>> login(
    String email,
    String password,
  ) async {
    if (!await _networkInfo.isConnected) {
      return const Left(NetworkException('No internet connection'));
    }

    try {
      _logger.i('[Auth] Authentication Started');
      final entity = await _remoteDataSource.login(email, password);
      await _localDataSource.saveSession(entity.session!, user: entity.user);
      _logger.i('[Auth] Authentication Success');
      return Right(entity);
    } catch (e) {
      _logger.e('[Auth] Authentication Failure: $e');
      return Left(_mapError(e, 'Login failed'));
    }
  }

  @override
  Future<Either<AppException, AuthEntity>> register(
    String email,
    String password,
    String name,
  ) async {
    if (!await _networkInfo.isConnected) {
      return const Left(NetworkException('No internet connection'));
    }

    try {
      _logger.i('[Auth] Registration Started');
      final entity = await _remoteDataSource.register(email, password, name);
      _logger.i('[Auth] Registration Success');
      return Right(entity);
    } catch (e) {
      _logger.e('[Auth] Registration Failure: $e');
      return Left(_mapError(e, 'Registration failed'));
    }
  }

  @override
  Future<Either<AppException, void>> logout() async {
    try {
      final session = await _localDataSource.getSession();
      final refreshToken = session?.refreshToken;
      await _localDataSource.clearSession();
      if (refreshToken != null) {
        await _remoteDataSource.logout(refreshToken);
      } else {
        await _remoteDataSource.logout();
      }
      return const Right(null);
    } catch (e) {
      await _localDataSource.clearSession();
      return const Right(null);
    }
  }

  @override
  Future<Either<AppException, AuthEntity>> refreshSession() async {
    if (!await _networkInfo.isConnected) {
      return const Left(NetworkException('No internet connection'));
    }

    try {
      _logger.i('[Auth] Refreshing Session');
      final existingUser = await _localDataSource.getUser();
      final session = await _localDataSource.getSession();
      final refreshToken = session?.refreshToken;
      final entity = await _remoteDataSource.refreshSession(refreshToken);
      final updatedUser = entity.user ?? existingUser;
      await _localDataSource.saveSession(entity.session!, user: updatedUser);
      _logger.i('[Auth] Refresh Success');
      return Right(
        AuthEntity(
          status: AuthStatus.authenticated,
          session: entity.session,
          user: updatedUser,
        ),
      );
    } catch (e) {
      _logger.e('[Auth] Refresh Failure: $e');
      await _localDataSource.clearSession();
      return Left(_mapError(e, 'Session expired. Please log in again.'));
    }
  }

  @override
  Future<Either<AppException, void>> resetPassword(String email) async {
    return const Left(ServerException('Not implemented'));
  }

  @override
  Future<Either<AppException, AuthEntity>> restoreSession() async {
    final session = await _localDataSource.getSession();
    if (session == null) {
      return const Left(ServerException('No session found'));
    }

    if (session.isExpired) {
      // Attempt to refresh
      return refreshSession();
    }

    final user = await _localDataSource.getUser();
    final entity = AuthEntity(
      status: AuthStatus.authenticated,
      session: session,
      user: user,
    );
    return Right(entity);
  }

  @override
  Future<Either<AppException, void>> verifyEmail(String code) async {
    return const Left(ServerException('Not implemented'));
  }
}
