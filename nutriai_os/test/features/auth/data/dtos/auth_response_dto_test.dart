import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/auth/data/dtos/responses/auth_response_dto.dart';

void main() {
  group('AuthResponseDto Deserialization Tests', () {
    test('correctly parses production backend envelope structure', () {
      final json = {
        'data': {
          'accessToken': 'test_access_token_123',
          'refreshToken': 'test_refresh_token_456',
          'user': {
            'id': 'user_id_789',
            'email': 'testuser@example.com',
            'name': 'Test User',
          },
        },
      };

      final dto = AuthResponseDto.fromJson(json);

      expect(dto.accessToken, equals('test_access_token_123'));
      expect(dto.refreshToken, equals('test_refresh_token_456'));
      expect(dto.userId, equals('user_id_789'));
      expect(dto.email, equals('testuser@example.com'));
      expect(dto.name, equals('Test User'));
      expect(dto.expiresIn, equals(86400));
    });

    test('correctly parses flat legacy JSON structure for backward compatibility', () {
      final json = {
        'accessToken': 'legacy_access_token',
        'refreshToken': 'legacy_refresh_token',
        'expiresIn': 3600,
        'userId': 'legacy_user_123',
        'email': 'legacy@example.com',
        'name': 'Legacy User',
      };

      final dto = AuthResponseDto.fromJson(json);

      expect(dto.accessToken, equals('legacy_access_token'));
      expect(dto.refreshToken, equals('legacy_refresh_token'));
      expect(dto.expiresIn, equals(3600));
      expect(dto.userId, equals('legacy_user_123'));
      expect(dto.email, equals('legacy@example.com'));
      expect(dto.name, equals('Legacy User'));
    });
  });
}
