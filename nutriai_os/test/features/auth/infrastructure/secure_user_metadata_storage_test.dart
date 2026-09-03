import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/features/auth/infrastructure/secure_auth_token_storage.dart';

class MockFlutterSecureStorage extends Mock implements FlutterSecureStorage {}

void main() {
  group('SecureUserMetadataStorage Tests', () {
    late MockFlutterSecureStorage mockSecureStorage;
    late SecureAuthTokenStorage tokenStorage;

    setUp(() {
      mockSecureStorage = MockFlutterSecureStorage();
      tokenStorage = SecureAuthTokenStorage(mockSecureStorage);
    });

    test('saveUserMetadata writes all required metadata keys to secure storage',
        () async {
      when(() => mockSecureStorage.write(
            key: any(named: 'key'),
            value: any(named: 'value'),
          ),).thenAnswer((_) async {});

      await tokenStorage.saveUserMetadata(
        userId: 'usr_12345',
        email: 'user@test.com',
        displayName: 'Test User',
        isEmailVerified: true,
        isProfileCompleted: true,
      );

      verify(() => mockSecureStorage.write(
            key: 'secure_user_id',
            value: 'usr_12345',
          ),).called(1);
      verify(() => mockSecureStorage.write(
            key: 'secure_user_email',
            value: 'user@test.com',
          ),).called(1);
      verify(() => mockSecureStorage.write(
            key: 'secure_user_display_name',
            value: 'Test User',
          ),).called(1);
    });

    test('readUserMetadata reconstructs map cleanly from secure storage',
        () async {
      when(() => mockSecureStorage.read(key: 'secure_user_id'))
          .thenAnswer((_) async => 'usr_12345');
      when(() => mockSecureStorage.read(key: 'secure_user_email'))
          .thenAnswer((_) async => 'user@test.com');
      when(() => mockSecureStorage.read(key: 'secure_user_display_name'))
          .thenAnswer((_) async => 'Test User');
      when(() => mockSecureStorage.read(key: 'secure_user_email_verified'))
          .thenAnswer((_) async => 'true');
      when(() => mockSecureStorage.read(key: 'secure_user_profile_completed'))
          .thenAnswer((_) async => 'true');

      final result = await tokenStorage.readUserMetadata();

      expect(result, isNotNull);
      expect(result!['userId'], 'usr_12345');
      expect(result['email'], 'user@test.com');
      expect(result['displayName'], 'Test User');
      expect(result['isEmailVerified'], isTrue);
      expect(result['isProfileCompleted'], isTrue);
    });

    test('clearTokens also clears all user metadata keys', () async {
      when(() => mockSecureStorage.delete(key: any(named: 'key')))
          .thenAnswer((_) async {});

      await tokenStorage.clearTokens();

      verify(() => mockSecureStorage.delete(key: 'secure_access_token'))
          .called(1);
      verify(() => mockSecureStorage.delete(key: 'secure_refresh_token'))
          .called(1);
      verify(() => mockSecureStorage.delete(key: 'secure_user_id')).called(1);
      verify(() => mockSecureStorage.delete(key: 'secure_user_email'))
          .called(1);
      verify(() => mockSecureStorage.delete(key: 'secure_user_display_name'))
          .called(1);
    });
  });
}
