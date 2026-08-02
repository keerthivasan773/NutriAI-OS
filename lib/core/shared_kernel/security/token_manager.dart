/// Manages secure authentication tokens.
abstract class TokenManager {
  Future<String?> getToken();
  Future<void> saveToken(String token);
  Future<void> clearToken();
}
