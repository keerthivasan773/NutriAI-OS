import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../../../core/shared_kernel/domain/use_case.dart';
import '../../domain/repositories/authentication_repository.dart';

class VerifyEmailUseCase implements UseCase<void, String> {
  final AuthenticationRepository _repository;
  const VerifyEmailUseCase(this._repository);

  @override
  Future<Either<AppException, void>> call(String code) {
    return _repository.verifyEmail(code);
  }
}
