/// Interface for parsing JWT tokens securely without third-party dependencies in the core.
abstract class JwtParser {
  Map<String, dynamic> parse(String token);
  bool isExpired(String token);
}
