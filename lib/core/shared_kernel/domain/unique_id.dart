import 'package:equatable/equatable.dart';
import 'package:uuid/uuid.dart';

/// A strongly typed unique identifier.
class UniqueId extends Equatable {
  final String value;

  const UniqueId._(this.value);

  /// Generates a new random UUID.
  factory UniqueId() {
    return UniqueId._(const Uuid().v4());
  }

  /// Creates a UniqueId from an existing string.
  factory UniqueId.fromUniqueString(String uniqueString) {
    return UniqueId._(uniqueString);
  }

  @override
  List<Object?> get props => [value];
}
