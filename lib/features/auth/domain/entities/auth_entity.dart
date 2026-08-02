import 'package:equatable/equatable.dart';
import 'user_entity.dart';
import 'session_entity.dart';
import '../value_objects/auth_status.dart';

/// Represents the aggregate authentication state of the application.
class AuthEntity extends Equatable {
  final AuthStatus status;
  final UserEntity? user;
  final SessionEntity? session;

  const AuthEntity({
    this.status = AuthStatus.unauthenticated,
    this.user,
    this.session,
  });

  @override
  List<Object?> get props => [status, user, session];
}
