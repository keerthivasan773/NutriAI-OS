import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../../../core/shared_kernel/domain/use_case.dart';
import '../../domain/repositories/authentication_repository.dart';

class ResetPasswordParams {
  final String newPassword;
  final String code;
  const ResetPasswordParams({required this.newPassword, required this.code});
}

class ResetPasswordUseCase implements UseCase<void, ResetPasswordParams> {
  final AuthenticationRepository _repository;
  const ResetPasswordUseCase(this._repository);

  @override
  Future<Either<AppException, void>> call(ResetPasswordParams params) {
    throw UnimplementedError('Reset Password logic goes here.');
  }
}
