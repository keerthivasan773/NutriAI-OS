import '../../domain/entities/session_entity.dart';
import '../../domain/entities/user_entity.dart';
import '../../../../core/shared_kernel/domain/unique_id.dart';
import '../../infrastructure/auth_token_storage.dart';

/// Abstract contract for local authentication storage operations.
abstract class LocalAuthenticationDataSource {
  Future<void> saveSession(SessionEntity session, {UserEntity? user});
  Future<SessionEntity?> getSession();
  Future<UserEntity?> getUser();
  Future<void> clearSession();
}

/// Implementation using Secure Storage (via AuthTokenStorage)
class LocalAuthenticationDataSourceImpl
    implements LocalAuthenticationDataSource {
  const LocalAuthenticationDataSourceImpl(this._tokenStorage);
  final AuthTokenStorage _tokenStorage;

  @override
  Future<void> saveSession(SessionEntity session, {UserEntity? user}) async {
    await _tokenStorage.saveTokens(
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
    );
    if (user != null) {
      await _tokenStorage.saveUserMetadata(
        userId: user.id.value,
        email: user.email,
        displayName: user.displayName,
        isEmailVerified: user.isEmailVerified,
        isProfileCompleted: user.isProfileCompleted,
      );
    }
  }

  @override
  Future<SessionEntity?> getSession() async {
    final accessToken = await _tokenStorage.readAccessToken();
    final refreshToken = await _tokenStorage.readRefreshToken();

    if (accessToken != null && accessToken.isNotEmpty) {
      return SessionEntity(
        accessToken: accessToken,
        refreshToken: refreshToken,
        expiresAt: DateTime.now().add(const Duration(days: 1)),
      );
    }
    return null;
  }

  @override
  Future<UserEntity?> getUser() async {
    final metadata = await _tokenStorage.readUserMetadata();
    if (metadata == null) return null;

    final userId = metadata['userId'] as String;
    final email = metadata['email'] as String;
    final displayName = metadata['displayName'] as String?;
    final isEmailVerified = metadata['isEmailVerified'] as bool? ?? true;
    final isProfileCompleted = metadata['isProfileCompleted'] as bool? ?? true;

    return UserEntity(
      id: UniqueId.fromUniqueString(userId),
      email: email,
      displayName: displayName,
      isEmailVerified: isEmailVerified,
      isProfileCompleted: isProfileCompleted,
    );
  }

  @override
  Future<void> clearSession() async {
    await _tokenStorage.clearTokens();
  }
}

