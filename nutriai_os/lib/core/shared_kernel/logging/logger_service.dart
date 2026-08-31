import 'package:flutter/foundation.dart';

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

/// A default implementation of LoggerService using debugPrint.
class DefaultLoggerService implements LoggerService {
  @override
  void v(dynamic message, [dynamic error, StackTrace? stackTrace]) {
    debugPrint('[VERBOSE] $message ${error ?? ""}');
  }

  @override
  void d(dynamic message, [dynamic error, StackTrace? stackTrace]) {
    debugPrint('[DEBUG] $message ${error ?? ""}');
  }

  @override
  void i(dynamic message, [dynamic error, StackTrace? stackTrace]) {
    debugPrint('[INFO] $message ${error ?? ""}');
  }

  @override
  void w(dynamic message, [dynamic error, StackTrace? stackTrace]) {
    debugPrint('[WARN] $message ${error ?? ""}');
  }

  @override
  void e(dynamic message, [dynamic error, StackTrace? stackTrace]) {
    debugPrint('[ERROR] $message ${error ?? ""} ${stackTrace ?? ""}');
  }
}
