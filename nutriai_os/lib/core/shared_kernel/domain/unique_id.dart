import 'package:equatable/equatable.dart';
import 'package:uuid/uuid.dart';

/// A strongly typed unique identifier.
class UniqueId extends Equatable {
  /// Generates a new random UUID.
  factory UniqueId() {
    return UniqueId._(const Uuid().v4());
  }

  const UniqueId._(this.value);

  /// Creates a UniqueId from an existing string.
  factory UniqueId.fromUniqueString(String uniqueString) {
    return UniqueId._(uniqueString);
  }
  final String value;

  @override
  List<Object?> get props => [value];
}
