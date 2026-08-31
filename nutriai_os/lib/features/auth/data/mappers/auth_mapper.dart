import '../dtos/responses/auth_response_dto.dart';
import '../../domain/entities/auth_entity.dart';
import '../../domain/entities/user_entity.dart';
import '../../domain/entities/session_entity.dart';
import '../../domain/value_objects/auth_status.dart';
import '../../../../core/shared_kernel/domain/unique_id.dart';

/// Maps authentication Data Transfer Objects (DTOs) to Domain Entities.
class AuthMapper {
  static AuthEntity toEntity(AuthResponseDto dto) {
    final user = UserEntity(
      id: UniqueId.fromUniqueString(dto.userId),
      email: dto.email,
      displayName: dto.name,
      isEmailVerified: true,
      isProfileCompleted: true,
    );

    final session = SessionEntity(
      accessToken: dto.accessToken,
      refreshToken: dto.refreshToken,
      expiresAt: DateTime.now().add(Duration(seconds: dto.expiresIn)),
    );

    return AuthEntity(
      status: AuthStatus.authenticated,
      user: user,
      session: session,
    );
  }
}
