import 'unique_id.dart';
import 'package:equatable/equatable.dart';

/// Base class for all domain entities.
/// Enforces an identifier and equality based on the ID.
abstract class BaseEntity extends Equatable {
  final UniqueId id;

  const BaseEntity(this.id);

  @override
  List<Object?> get props => [id];
}
