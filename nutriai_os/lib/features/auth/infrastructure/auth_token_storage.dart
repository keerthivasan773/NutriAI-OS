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

  /// Saves user metadata to storage for cold-start identity restoration.
  Future<void> saveUserMetadata({
    required String userId,
    required String email,
    String? displayName,
    bool isEmailVerified = true,
    bool isProfileCompleted = true,
  });

  /// Reads stored user metadata.
  Future<Map<String, dynamic>?> readUserMetadata();

  /// Clears stored user metadata.
  Future<void> clearUserMetadata();
}

