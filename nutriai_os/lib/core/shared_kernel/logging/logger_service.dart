/// Interface for the application logger.
abstract class LoggerService {
  /// Log a verbose message.
  void v(dynamic message, [dynamic error, StackTrace? stackTrace]);

  /// Log a debug message.
  void d(dynamic message, [dynamic error, StackTrace? stackTrace]);

  /// Log an info message.
  void i(dynamic message, [dynamic error, StackTrace? stackTrace]);

  /// Log a warning message.
  void w(dynamic message, [dynamic error, StackTrace? stackTrace]);

  /// Log an error message.
  void e(dynamic message, [dynamic error, StackTrace? stackTrace]);
}

/// A default implementation of LoggerService using the logger package.
class DefaultLoggerService implements LoggerService {
  // TODO: integrate with logger package.
  @override
  void v(dynamic message, [dynamic error, StackTrace? stackTrace]) {}

  @override
  void d(dynamic message, [dynamic error, StackTrace? stackTrace]) {}

  @override
  void i(dynamic message, [dynamic error, StackTrace? stackTrace]) {}

  @override
  void w(dynamic message, [dynamic error, StackTrace? stackTrace]) {}

  @override
  void e(dynamic message, [dynamic error, StackTrace? stackTrace]) {}
}
