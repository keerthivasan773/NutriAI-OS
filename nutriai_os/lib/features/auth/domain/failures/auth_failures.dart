import '../../../../core/shared_kernel/domain/exceptions.dart';

/// Represents a failure specific to authentication.
abstract class AuthFailure extends AppException {
  const AuthFailure(super.message, {super.code});
}

class InvalidCredentialsFailure extends AuthFailure {
  const InvalidCredentialsFailure([
    super.message = 'Invalid email or password.',
  ]) : super(code: 'AUTH-001');
}

class EmailAlreadyInUseFailure extends AuthFailure {
  const EmailAlreadyInUseFailure([
    super.message = 'This email is already registered. Please log in.',
  ]) : super(code: 'AUTH-002');
}

class WeakPasswordFailure extends AuthFailure {
  const WeakPasswordFailure()
      : super('The provided password is too weak.', code: 'AUTH-003');
}

class TokenExpiredFailure extends AuthFailure {
  const TokenExpiredFailure()
      : super('The authentication session has expired.', code: 'AUTH-004');
}

class ValidationFailure extends AuthFailure {
  const ValidationFailure(super.message) : super(code: 'AUTH-VAL');
}
