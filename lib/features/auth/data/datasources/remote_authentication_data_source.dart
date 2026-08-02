import '../../domain/entities/auth_entity.dart';
import '../../domain/entities/session_entity.dart';
import '../mock/mock_auth_service.dart';
import '../../../../core/config/app_config.dart';

abstract class RemoteAuthenticationDataSource {
  Future<AuthEntity> login(String email, String password);
  Future<AuthEntity> register(String email, String password, String name);
  Future<void> logout();
  Future<void> resetPassword(String email);
  Future<void> verifyEmail(String code);
  Future<AuthEntity> refreshSession();
  Future<AuthEntity> restoreSession();
}

class RemoteAuthenticationDataSourceImpl implements RemoteAuthenticationDataSource {
  final MockAuthService? mockService;
  
  RemoteAuthenticationDataSourceImpl({this.mockService});

  @override
  Future<AuthEntity> login(String email, String password) async {
    if (AppConfig.useMockBackend && mockService != null) {
      return mockService!.login(email, password);
    }
    throw UnimplementedError('Production backend not implemented');
  }

  @override
  Future<AuthEntity> register(String email, String password, String name) async {
    if (AppConfig.useMockBackend && mockService != null) {
      return mockService!.register(email, password, name);
    }
    throw UnimplementedError('Production backend not implemented');
  }

  @override
  Future<void> logout() async {
    if (AppConfig.useMockBackend && mockService != null) {
      return mockService!.logout();
    }
  }

  @override
  Future<void> resetPassword(String email) async {}
  @override
  Future<void> verifyEmail(String code) async {}
  @override
  Future<AuthEntity> refreshSession() async { throw UnimplementedError(); }
  @override
  Future<AuthEntity> restoreSession() async { throw UnimplementedError(); }
}
