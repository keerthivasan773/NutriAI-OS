import '../../domain/entities/session_entity.dart';
import '../../infrastructure/auth_token_storage.dart';

/// Abstract contract for local authentication storage operations.
abstract class LocalAuthenticationDataSource {
  Future<void> saveSession(SessionEntity session);
  Future<SessionEntity?> getSession();
  Future<void> clearSession();
}

/// Implementation using Secure Storage (via AuthTokenStorage)
class LocalAuthenticationDataSourceImpl
    implements LocalAuthenticationDataSource {
  const LocalAuthenticationDataSourceImpl(this._tokenStorage);
  final AuthTokenStorage _tokenStorage;

  @override
  Future<void> saveSession(SessionEntity session) async {
    await _tokenStorage.saveTokens(
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
    );
  }

  @override
  Future<SessionEntity?> getSession() async {
    final accessToken = await _tokenStorage.readAccessToken();
    final refreshToken = await _tokenStorage.readRefreshToken();

    if (accessToken != null && accessToken.isNotEmpty) {
      // For M2, we construct the session. Expiry logic can be enriched later.
      return SessionEntity(
        accessToken: accessToken,
        refreshToken: refreshToken,
        expiresAt: DateTime.now().add(const Duration(days: 1)),
      );
    }
    return null;
  }

  @override
  Future<void> clearSession() async {
    await _tokenStorage.clearTokens();
  }
}
