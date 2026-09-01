import '../../domain/entities/auth_entity.dart';
import '../../domain/entities/user_entity.dart';
import '../../domain/entities/session_entity.dart';
import '../../../../core/shared_kernel/domain/unique_id.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../datasources/remote_authentication_data_source.dart';

class MockAuthService implements RemoteAuthenticationDataSource {
  @override
  Future<AuthEntity> login(String email, String password) async {
    await Future.delayed(const Duration(seconds: 2));
    if (email.isEmpty || password.isEmpty) {
      throw const ServerException('Email and password cannot be empty.');
    }
    if (password == 'wrongpassword') {
      throw const ServerException('Invalid credentials.');
    }
    return AuthEntity(
      user: UserEntity(
        id: UniqueId.fromUniqueString('usr_123'),
        email: email,
        displayName: 'Mock User',
        isEmailVerified: true,
        isProfileCompleted: true,
      ),
      session: SessionEntity(
        accessToken: 'mock_access_token',
        refreshToken: 'mock_refresh_token',
        expiresAt: DateTime.now().add(const Duration(days: 30)),
      ),
    );
  }

  @override
  Future<AuthEntity> register(
    String email,
    String password,
    String name,
  ) async {
    await Future.delayed(const Duration(seconds: 2));
    if (email.isEmpty || password.isEmpty || name.isEmpty) {
      throw const ServerException('All fields are required.');
    }
    return AuthEntity(
      user: UserEntity(
        id: UniqueId.fromUniqueString('usr_124'),
        email: email,
        displayName: name,
        isEmailVerified: false,
        isProfileCompleted: false,
      ),
      session: SessionEntity(
        accessToken: 'mock_access_token',
        refreshToken: 'mock_refresh_token',
        expiresAt: DateTime.now().add(const Duration(days: 30)),
      ),
    );
  }

  @override
  Future<void> logout([String? refreshToken]) async {
    await Future.delayed(const Duration(milliseconds: 500));
  }

  @override
  Future<void> resetPassword(String email) async {
    await Future.delayed(const Duration(seconds: 1));
  }

  @override
  Future<void> verifyEmail(String code) async {
    await Future.delayed(const Duration(seconds: 1));
  }

  @override
  Future<AuthEntity> refreshSession([String? refreshToken]) async {
    throw const ServerException('Not implemented');
  }

  @override
  Future<AuthEntity> restoreSession() async {
    throw const ServerException('Not implemented');
  }
}
