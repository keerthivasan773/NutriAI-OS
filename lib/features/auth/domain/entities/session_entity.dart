import 'package:equatable/equatable.dart';

/// Represents an active authentication session.
class SessionEntity extends Equatable {
  final String accessToken;
  final String? refreshToken;
  final DateTime expiresAt;

  const SessionEntity({
    required this.accessToken,
    this.refreshToken,
    required this.expiresAt,
  });

  bool get isExpired => DateTime.now().isAfter(expiresAt);

  @override
  List<Object?> get props => [accessToken, refreshToken, expiresAt];
}
