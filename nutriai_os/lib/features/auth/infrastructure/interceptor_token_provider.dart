import '../../../core/network/auth_interceptor.dart';
import '../../auth/domain/repositories/authentication_repository.dart';
import 'auth_token_storage.dart';

/// Bridges the core network interceptor with the Auth feature.
class InterceptorTokenProvider implements AccessTokenProvider {
  InterceptorTokenProvider(this._storage, this._repositoryResolver);
  final AuthTokenStorage _storage;

  // We use a getter function to lazily resolve the repository.
  // This breaks the circular dependency: ApiClient -> AuthInterceptor -> AuthRepository -> ApiClient
  final AuthenticationRepository Function() _repositoryResolver;

  @override
  Future<String?> getAccessToken() => _storage.readAccessToken();

  @override
  Future<void> clearTokens() => _storage.clearTokens();

  @override
  Future<bool> refreshToken() async {
    final repo = _repositoryResolver();
    final result = await repo.refreshSession();
    return result.isRight;
  }
}
