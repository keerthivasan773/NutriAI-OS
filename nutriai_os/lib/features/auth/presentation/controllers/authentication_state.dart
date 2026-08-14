import 'package:freezed_annotation/freezed_annotation.dart';
import '../../domain/entities/auth_entity.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';

part 'authentication_state.freezed.dart';

@freezed
class AuthenticationState with _$AuthenticationState {
  const factory AuthenticationState.initial() = _Initial;
  const factory AuthenticationState.loading() = _Loading;
  const factory AuthenticationState.authenticated(AuthEntity auth) =
      _Authenticated;
  const factory AuthenticationState.unauthenticated() = _Unauthenticated;
  const factory AuthenticationState.emailVerificationPending(String email) =
      _EmailVerificationPending;
  const factory AuthenticationState.profileCompletionPending(AuthEntity auth) =
      _ProfileCompletionPending;
  const factory AuthenticationState.error(AppException error) = _Error;
}
