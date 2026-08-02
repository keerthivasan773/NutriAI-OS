import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../entities/auth_entity.dart';
import '../entities/user_entity.dart';

/// Abstract contract for authentication operations.
abstract class AuthenticationRepository {
  Future<Either<AppException, AuthEntity>> login(String email, String password);
  Future<Either<AppException, AuthEntity>> register(String email, String password, String name);
  Future<Either<AppException, void>> logout();
  Future<Either<AppException, AuthEntity>> restoreSession();
  Future<Either<AppException, AuthEntity>> refreshSession();
  Future<Either<AppException, void>> resetPassword(String email);
  Future<Either<AppException, void>> verifyEmail(String code);
}
