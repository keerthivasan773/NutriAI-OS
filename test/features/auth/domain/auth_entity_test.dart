import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/auth/domain/entities/auth_entity.dart';

void main() {
  group('AuthEntity', () {
    test('supports value equality', () {
      const entity1 = AuthEntity(
        id: '1',
        email: 'test@test.com',
        name: 'Test',
        isVerified: true,
        isProfileComplete: true,
      );
      
      const entity2 = AuthEntity(
        id: '1',
        email: 'test@test.com',
        name: 'Test',
        isVerified: true,
        isProfileComplete: true,
      );

      const entity3 = AuthEntity(
        id: '2',
        email: 'test@test.com',
        name: 'Test',
        isVerified: true,
        isProfileComplete: true,
      );

      expect(entity1, equals(entity2));
      expect(entity1, isNot(equals(entity3)));
    });
  });
}
