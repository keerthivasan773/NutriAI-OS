import 'package:equatable/equatable.dart';

/// Abstract class representing an error or failure within the application.
abstract class Failure extends Equatable {
  const Failure({required this.message, this.error});

  /// User-friendly error message.
  final String message;

  /// Optional underlying exception or error object.
  final Object? error;

  @override
  List<Object?> get props => [message, error];
}

/// Represents a failure that occurred on the server/network.
class ServerFailure extends Failure {
  const ServerFailure({required super.message, super.error});
}

/// Represents a failure that occurred during local caching or storage.
class CacheFailure extends Failure {
  const CacheFailure({required super.message, super.error});
}

/// Represents a failure due to invalid input or generic application logic.
class AppFailure extends Failure {
  const AppFailure({required super.message, super.error});
}
