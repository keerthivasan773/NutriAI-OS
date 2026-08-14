import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/auth/domain/entities/auth_entity.dart';
import 'package:nutriai_os/features/auth/domain/entities/user_entity.dart';
import 'package:nutriai_os/core/shared_kernel/domain/unique_id.dart';

void main() {
  group('AuthEntity', () {
    test('supports value equality', () {
      final entity1 = AuthEntity(
        user: UserEntity(
          id: UniqueId.fromUniqueString('1'),
          email: 'test@test.com',
          displayName: 'Test',
          isEmailVerified: true,
          isProfileCompleted: true,
        ),
      );

      final entity2 = AuthEntity(
        user: UserEntity(
          id: UniqueId.fromUniqueString('1'),
          email: 'test@test.com',
          displayName: 'Test',
          isEmailVerified: true,
          isProfileCompleted: true,
        ),
      );

      final entity3 = AuthEntity(
        user: UserEntity(
          id: UniqueId.fromUniqueString('2'),
          email: 'test@test.com',
          displayName: 'Test',
          isEmailVerified: true,
          isProfileCompleted: true,
        ),
      );

      expect(entity1, equals(entity2));
      expect(entity1, isNot(equals(entity3)));
    });
  });
}
