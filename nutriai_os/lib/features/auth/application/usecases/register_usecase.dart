import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../../../core/shared_kernel/domain/use_case.dart';
import '../../domain/entities/auth_entity.dart';
import '../../domain/repositories/authentication_repository.dart';

class RegisterParams {
  const RegisterParams({
    required this.email,
    required this.password,
    required this.name,
  });
  final String email;
  final String password;
  final String name;
}

class RegisterUseCase implements UseCase<AuthEntity, RegisterParams> {
  const RegisterUseCase(this._repository);
  final AuthenticationRepository _repository;

  @override
  Future<Either<AppException, AuthEntity>> call(RegisterParams params) {
    return _repository.register(params.email, params.password, params.name);
  }
}
