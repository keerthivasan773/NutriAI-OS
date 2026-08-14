/// Base class for all application exceptions.
abstract class AppException implements Exception {
  const AppException(this.message, {this.code});
  final String message;
  final String? code;

  @override
  String toString() =>
      'AppException: $message ${code != null ? '($code)' : ''}';
}

/// Thrown when a network request fails.
class NetworkException extends AppException {
  const NetworkException(super.message, {super.code});
}

/// Thrown when an internal server error occurs.
class ServerException extends AppException {
  const ServerException(super.message, {super.code});
}

/// Thrown when local caching fails.
class CacheException extends AppException {
  const CacheException(super.message, {super.code});
}
