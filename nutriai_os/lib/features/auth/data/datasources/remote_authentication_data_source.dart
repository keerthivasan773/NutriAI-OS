import '../../domain/entities/auth_entity.dart';
import '../dtos/responses/auth_response_dto.dart';
import '../../../../core/network/api_client.dart';
import '../mappers/auth_mapper.dart';
import '../dtos/requests/login_request_dto.dart';
import '../dtos/requests/register_request_dto.dart';

abstract class RemoteAuthenticationDataSource {
  Future<AuthEntity> login(String email, String password);
  Future<AuthEntity> register(String email, String password, String name);
  Future<void> logout([String? refreshToken]);
  Future<void> resetPassword(String email);
  Future<void> verifyEmail(String code);
  Future<AuthEntity> refreshSession([String? refreshToken]);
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
  Future<void> logout([String? refreshToken]) async {
    try {
      final data = refreshToken != null ? {'refreshToken': refreshToken} : null;
      await _apiClient.post<dynamic>(_logoutEndpoint, data: data);
    } catch (_) {
      // Ignore network errors on logout.
    }
  }

  @override
  Future<AuthEntity> refreshSession([String? refreshToken]) async {
    final data = refreshToken != null ? {'refreshToken': refreshToken} : null;
    final response = await _apiClient.post<Map<String, dynamic>>(
      _refreshEndpoint,
      data: data,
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
