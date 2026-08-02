import '../../domain/entities/session_entity.dart';
import '../../../../core/shared_kernel/security/token_manager.dart';
import '../../../../core/shared_kernel/security/session_manager.dart';

/// Abstract contract for local authentication storage operations.
abstract class LocalAuthenticationDataSource {
  Future<void> saveSession(SessionEntity session);
  Future<SessionEntity?> getSession();
  Future<void> clearSession();
}

/// Implementation using core security managers to ensure proper separation of concerns.
class LocalAuthenticationDataSourceImpl implements LocalAuthenticationDataSource {
  final TokenManager _tokenManager;
  final SessionManager _sessionManager;

  const LocalAuthenticationDataSourceImpl(this._tokenManager, this._sessionManager);

  @override
  Future<void> saveSession(SessionEntity session) async {
    await _tokenManager.saveToken(session.accessToken);
    await _sessionManager.startSession();
    // In a full implementation, you would also securely store expiry and refresh token.
  }

  @override
  Future<SessionEntity?> getSession() async {
    final token = await _tokenManager.getToken();
    final isActive = await _sessionManager.isActive;
    
    if (token != null && isActive) {
      // Return a rebuilt SessionEntity (expiry logic deferred in this architecture stub)
      return SessionEntity(
        accessToken: token,
        expiresAt: DateTime.now().add(const Duration(days: 1)),
      );
    }
    return null;
  }

  @override
  Future<void> clearSession() async {
    await _tokenManager.clearToken();
    await _sessionManager.endSession();
  }
}
