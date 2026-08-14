import '../../domain/entities/auth_entity.dart';
import '../dtos/responses/auth_response_dto.dart';
import '../../../../core/network/api_client.dart';
import '../mappers/auth_mapper.dart';
import '../dtos/requests/login_request_dto.dart';
import '../dtos/requests/register_request_dto.dart';

abstract class RemoteAuthenticationDataSource {
  Future<AuthEntity> login(String email, String password);
  Future<AuthEntity> register(String email, String password, String name);
  Future<void> logout();
  Future<void> resetPassword(String email);
  Future<void> verifyEmail(String code);
  Future<AuthEntity> refreshSession();
  Future<AuthEntity> restoreSession();
}

class RemoteAuthenticationDataSourceImpl
    implements RemoteAuthenticationDataSource {
  RemoteAuthenticationDataSourceImpl(this._apiClient);
  final ApiClient _apiClient;

  // --- PROVISIONAL BACKEND CONTRACTS ---
  // The backend contract is currently unverified. These endpoints and models
  // represent standard architectural assumptions.
  static const String _loginEndpoint = '/api/v1/auth/login';
  static const String _registerEndpoint = '/api/v1/auth/register';
  static const String _logoutEndpoint = '/api/v1/auth/logout';
  static const String _refreshEndpoint = '/api/v1/auth/refresh';

  @override
  Future<AuthEntity> login(String email, String password) async {
    final requestDto = LoginRequestDto(email: email, password: password);
    final response = await _apiClient.post<Map<String, dynamic>>(
      _loginEndpoint,
      data: requestDto.toJson(),
      extra: {'requiresAuth': false},
    );

    final dto = AuthResponseDto.fromJson(response.data!);
    return AuthMapper.toEntity(dto);
  }

  @override
  Future<AuthEntity> register(
    String email,
    String password,
    String name,
  ) async {
    final requestDto = RegisterRequestDto(
      email: email,
      password: password,
      name: name,
    );
    final response = await _apiClient.post<Map<String, dynamic>>(
      _registerEndpoint,
      data: requestDto.toJson(),
      extra: {'requiresAuth': false},
    );

    final dto = AuthResponseDto.fromJson(response.data!);
    return AuthMapper.toEntity(dto);
  }

  @override
  Future<void> logout() async {
    // Optionally notify backend. If it fails, we ignore it since local logout must still proceed.
    try {
      await _apiClient.post<dynamic>(_logoutEndpoint);
    } catch (_) {
      // Ignore network errors on logout.
    }
  }

  @override
  Future<AuthEntity> refreshSession() async {
    // Note: The interceptor will not catch 401s for requests that have 'requiresAuth': false
    // However, refresh endpoint typically needs a refresh token either via cookie or body.
    // If sent via header, it might bypass the standard AuthInterceptor or use a custom one.
    // Assuming refresh token is sent via secure HTTP-only cookie by the backend, or we post it.
    // Let's assume standard behavior where the backend reads a refresh token.
    final response = await _apiClient.post<Map<String, dynamic>>(
      _refreshEndpoint,
      extra: {'requiresAuth': false},
    );

    final dto = AuthResponseDto.fromJson(response.data!);
    return AuthMapper.toEntity(dto);
  }

  @override
  Future<void> resetPassword(String email) async {
    throw UnimplementedError('Provisional reset password not yet mapped');
  }

  @override
  Future<void> verifyEmail(String code) async {
    throw UnimplementedError('Provisional verify email not yet mapped');
  }

  @override
  Future<AuthEntity> restoreSession() async {
    throw UnimplementedError('Restore session is handled locally primarily');
  }
}
