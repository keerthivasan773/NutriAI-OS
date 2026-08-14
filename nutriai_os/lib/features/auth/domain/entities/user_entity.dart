import '../../../../core/shared_kernel/domain/base_entity.dart';
import '../../../../core/shared_kernel/domain/unique_id.dart';

/// Represents an authenticated user in the system.
class UserEntity extends BaseEntity {
  const UserEntity({
    required UniqueId id,
    required this.email,
    this.displayName,
    this.isEmailVerified = false,
    this.isProfileCompleted = false,
  }) : super(id);
  final String email;
  final String? displayName;
  final bool isEmailVerified;
  final bool isProfileCompleted;

  @override
  List<Object?> get props => [
        id,
        email,
        displayName,
        isEmailVerified,
        isProfileCompleted,
      ];
}
