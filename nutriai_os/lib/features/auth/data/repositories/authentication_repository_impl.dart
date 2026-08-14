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
      await _localDataSource.saveSession(entity.session!);
      _logger.i('[Auth] Authentication Success');
      return Right(entity);
    } catch (e) {
      _logger.e('[Auth] Authentication Failure: $e');
      return const Left(InvalidCredentialsFailure());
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
      await _localDataSource.saveSession(entity.session!);
      _logger.i('[Auth] Registration Success');
      return Right(entity);
    } catch (e) {
      _logger.e('[Auth] Registration Failure: $e');
      if (e is AppException) {
        return Left(e);
      }
      return const Left(ServerException('Registration failed'));
    }
  }

  @override
  Future<Either<AppException, void>> logout() async {
    try {
      await _localDataSource.clearSession();
      await _remoteDataSource.logout();
      return const Right(null);
    } catch (e) {
      return Left(ServerException(e.toString()));
    }
  }

  @override
  Future<Either<AppException, AuthEntity>> refreshSession() async {
    if (!await _networkInfo.isConnected) {
      return const Left(NetworkException('No internet connection'));
    }

    try {
      _logger.i('[Auth] Refreshing Session');
      final entity = await _remoteDataSource.refreshSession();
      await _localDataSource.saveSession(entity.session!);
      _logger.i('[Auth] Refresh Success');
      return Right(entity);
    } catch (e) {
      _logger.e('[Auth] Refresh Failure: $e');
      // If refresh fails, clear the session locally as well
      await _localDataSource.clearSession();
      return const Left(TokenExpiredFailure());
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

    // Since we don't have a /me endpoint in M2 provisional, we reconstruct AuthEntity from session.
    // In M3/M4, we will fetch user profile.
    final entity = AuthEntity(
      status: AuthStatus.authenticated,
      session: session,
    );
    return Right(entity);
  }

  @override
  Future<Either<AppException, void>> verifyEmail(String code) async {
    return const Left(ServerException('Not implemented'));
  }
}
