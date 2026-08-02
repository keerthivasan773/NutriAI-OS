import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/entities/auth_entity.dart';
import '../../domain/failures/auth_failures.dart';
import '../../domain/repositories/authentication_repository.dart';
import '../datasources/local_authentication_data_source.dart';
import '../datasources/remote_authentication_data_source.dart';
import '../dtos/requests/login_request_dto.dart';
import '../dtos/requests/register_request_dto.dart';
import '../mappers/auth_mapper.dart';
import '../../../../core/shared_kernel/network/network_info.dart';
import '../../../../core/shared_kernel/logging/logger_service.dart';

/// Implementation of the AuthenticationRepository.
class AuthenticationRepositoryImpl implements AuthenticationRepository {
  final RemoteAuthenticationDataSource _remoteDataSource;
  final LocalAuthenticationDataSource _localDataSource;
  final NetworkInfo _networkInfo;
  final LoggerService _logger;

  AuthenticationRepositoryImpl({
    required RemoteAuthenticationDataSource remoteDataSource,
    required LocalAuthenticationDataSource localDataSource,
    required NetworkInfo networkInfo,
    required LoggerService logger,
  })  : _remoteDataSource = remoteDataSource,
        _localDataSource = localDataSource,
        _networkInfo = networkInfo,
        _logger = logger;

  @override
  Future<Either<AppException, AuthEntity>> login(String email, String password) async {
    if (!await _networkInfo.isConnected) {
      return const Left(NetworkException('No internet connection'));
    }

    try {
      _logger.info('Authentication Started', tag: 'Auth');
      final dto = await _remoteDataSource.login(LoginRequestDto(email: email, password: password));
      final entity = AuthMapper.toEntity(dto);
      await _localDataSource.saveSession(entity.session!);
      _logger.info('Authentication Success', tag: 'Auth');
      return Right(entity);
    } catch (e) {
      _logger.error('Authentication Failure: $e', tag: 'Auth');
      return const Left(InvalidCredentialsFailure());
    }
  }

  @override
  Future<Either<AppException, AuthEntity>> register(String email, String password, String name) async {
    // Scaffold implementation
    return const Left(ServerException('Not implemented'));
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
    return const Left(ServerException('Not implemented'));
  }

  @override
  Future<Either<AppException, void>> resetPassword(String email) async {
    return const Left(ServerException('Not implemented'));
  }

  @override
  Future<Either<AppException, AuthEntity>> restoreSession() async {
    final session = await _localDataSource.getSession();
    if (session == null || session.isExpired) {
      return const Left(TokenExpiredFailure());
    }
    // Return a mocked restoring state; real app would fetch user profile here.
    return const Left(ServerException('Not fully implemented'));
  }

  @override
  Future<Either<AppException, void>> verifyEmail(String code) async {
    return const Left(ServerException('Not implemented'));
  }
}
