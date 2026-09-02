import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'auth_token_storage.dart';

class SecureAuthTokenStorage implements AuthTokenStorage {
  SecureAuthTokenStorage(this._storage);
  final FlutterSecureStorage _storage;

  static const String _accessTokenKey = 'secure_access_token';
  static const String _refreshTokenKey = 'secure_refresh_token';
  static const String _userIdKey = 'secure_user_id';
  static const String _userEmailKey = 'secure_user_email';
  static const String _userDisplayNameKey = 'secure_user_display_name';
  static const String _userEmailVerifiedKey = 'secure_user_email_verified';
  static const String _userProfileCompletedKey = 'secure_user_profile_completed';

  @override
  Future<String?> readAccessToken() async {
    return await _storage.read(key: _accessTokenKey);
  }

  @override
  Future<String?> readRefreshToken() async {
    return await _storage.read(key: _refreshTokenKey);
  }

  @override
  Future<void> saveTokens({
    required String accessToken,
    String? refreshToken,
  }) async {
    await _storage.write(key: _accessTokenKey, value: accessToken);
    if (refreshToken != null) {
      await _storage.write(key: _refreshTokenKey, value: refreshToken);
    } else {
      await _storage.delete(key: _refreshTokenKey);
    }
  }

  @override
  Future<void> clearTokens() async {
    await _storage.delete(key: _accessTokenKey);
    await _storage.delete(key: _refreshTokenKey);
    await clearUserMetadata();
  }

  @override
  Future<void> saveUserMetadata({
    required String userId,
    required String email,
    String? displayName,
    bool isEmailVerified = true,
    bool isProfileCompleted = true,
  }) async {
    await _storage.write(key: _userIdKey, value: userId);
    await _storage.write(key: _userEmailKey, value: email);
    if (displayName != null && displayName.isNotEmpty) {
      await _storage.write(key: _userDisplayNameKey, value: displayName);
    } else {
      await _storage.delete(key: _userDisplayNameKey);
    }
    await _storage.write(
      key: _userEmailVerifiedKey,
      value: isEmailVerified.toString(),
    );
    await _storage.write(
      key: _userProfileCompletedKey,
      value: isProfileCompleted.toString(),
    );
  }

  @override
  Future<Map<String, dynamic>?> readUserMetadata() async {
    final userId = await _storage.read(key: _userIdKey);
    final email = await _storage.read(key: _userEmailKey);
    if (userId == null || userId.isEmpty || email == null || email.isEmpty) {
      return null;
    }

    final displayName = await _storage.read(key: _userDisplayNameKey);
    final isEmailVerifiedStr = await _storage.read(key: _userEmailVerifiedKey);
    final isProfileCompletedStr =
        await _storage.read(key: _userProfileCompletedKey);

    return {
      'userId': userId,
      'email': email,
      'displayName': displayName,
      'isEmailVerified': isEmailVerifiedStr != 'false',
      'isProfileCompleted': isProfileCompletedStr != 'false',
    };
  }

  @override
  Future<void> clearUserMetadata() async {
    await _storage.delete(key: _userIdKey);
    await _storage.delete(key: _userEmailKey);
    await _storage.delete(key: _userDisplayNameKey);
    await _storage.delete(key: _userEmailVerifiedKey);
    await _storage.delete(key: _userProfileCompletedKey);
  }
}

