import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../../../core/shared_kernel/domain/use_case.dart';
import '../../domain/repositories/authentication_repository.dart';

class LogoutUseCase implements UseCase<void, NoParams> {
  const LogoutUseCase(this._repository);
  final AuthenticationRepository _repository;

  @override
  Future<Either<AppException, void>> call(NoParams params) {
    return _repository.logout();
  }
}
