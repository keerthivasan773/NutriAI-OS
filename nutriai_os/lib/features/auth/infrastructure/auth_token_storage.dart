abstract class AuthTokenStorage {
  /// Reads the access token from storage.
  Future<String?> readAccessToken();

  /// Reads the refresh token from storage.
  Future<String?> readRefreshToken();

  /// Saves the access and refresh tokens to storage.
  Future<void> saveTokens({
    required String accessToken,
    String? refreshToken,
  });

  /// Clears all stored tokens.
  Future<void> clearTokens();
}
