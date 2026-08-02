import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../entities/auth_entity.dart';

/// Abstract contract for third-party OAuth providers (e.g. Google, Apple).
abstract class AuthenticationProvider {
  Future<Either<AppException, AuthEntity>> authenticate();
}
