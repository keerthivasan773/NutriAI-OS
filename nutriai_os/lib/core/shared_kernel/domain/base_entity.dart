import 'unique_id.dart';
import 'package:equatable/equatable.dart';

/// Base class for all domain entities.
/// Enforces an identifier and equality based on the ID.
abstract class BaseEntity extends Equatable {
  const BaseEntity(this.id);
  final UniqueId id;

  @override
  List<Object?> get props => [id];
}
