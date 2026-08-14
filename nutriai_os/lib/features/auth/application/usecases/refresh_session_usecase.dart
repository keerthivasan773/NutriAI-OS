import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../../../core/shared_kernel/domain/use_case.dart';
import '../../domain/entities/auth_entity.dart';
import '../../domain/repositories/authentication_repository.dart';

class RefreshSessionUseCase implements UseCase<AuthEntity, NoParams> {
  const RefreshSessionUseCase(this._repository);
  final AuthenticationRepository _repository;

  @override
  Future<Either<AppException, AuthEntity>> call(NoParams params) {
    return _repository.refreshSession();
  }
}
