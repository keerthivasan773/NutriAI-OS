import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../../../core/shared_kernel/domain/use_case.dart';
import '../../domain/repositories/authentication_repository.dart';

class ResetPasswordParams {
  const ResetPasswordParams({required this.newPassword, required this.code});
  final String newPassword;
  final String code;
}

class ResetPasswordUseCase implements UseCase<void, ResetPasswordParams> {
  const ResetPasswordUseCase(this._repository);
  final AuthenticationRepository _repository;

  @override
  Future<Either<AppException, void>> call(ResetPasswordParams params) {
    // ignore: unused_local_variable
    final repo = _repository;
    throw UnimplementedError('Reset Password logic goes here.');
  }
}
