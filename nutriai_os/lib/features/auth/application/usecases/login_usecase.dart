import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../../../core/shared_kernel/domain/use_case.dart';
import '../../domain/entities/auth_entity.dart';
import '../../domain/repositories/authentication_repository.dart';

class LoginParams {
  const LoginParams({required this.email, required this.password});
  final String email;
  final String password;
}

class LoginUseCase implements UseCase<AuthEntity, LoginParams> {
  const LoginUseCase(this._repository);
  final AuthenticationRepository _repository;

  @override
  Future<Either<AppException, AuthEntity>> call(LoginParams params) {
    return _repository.login(params.email, params.password);
  }
}
