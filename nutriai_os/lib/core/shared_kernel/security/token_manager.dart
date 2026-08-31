abstract class TokenManager {
  Future<String?> getToken();
  Future<void> saveToken(String token);
  Future<void> clearToken();
}

/// Default implementation of TokenManager using async token operations.
class DefaultTokenManager implements TokenManager {
  DefaultTokenManager({
    required this.readToken,
    required this.writeToken,
    required this.deleteToken,
  });

  final Future<String?> Function() readToken;
  final Future<void> Function(String token) writeToken;
  final Future<void> Function() deleteToken;

  @override
  Future<String?> getToken() => readToken();

  @override
  Future<void> saveToken(String token) => writeToken(token);

  @override
  Future<void> clearToken() => deleteToken();
}

