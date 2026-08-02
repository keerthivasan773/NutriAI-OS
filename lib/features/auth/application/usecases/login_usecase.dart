import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../../../core/shared_kernel/domain/use_case.dart';
import '../../domain/entities/auth_entity.dart';
import '../../domain/repositories/authentication_repository.dart';

class LoginParams {
  final String email;
  final String password;
  const LoginParams({required this.email, required this.password});
}

class LoginUseCase implements UseCase<AuthEntity, LoginParams> {
  final AuthenticationRepository _repository;
  const LoginUseCase(this._repository);

  @override
  Future<Either<AppException, AuthEntity>> call(LoginParams params) {
    return _repository.login(params.email, params.password);
  }
}
