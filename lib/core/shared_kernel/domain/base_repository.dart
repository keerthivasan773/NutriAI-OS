import 'base_entity.dart';
import 'unique_id.dart';
import 'either.dart';
import '../failures.dart';

/// Base interface for all repositories.
abstract class BaseRepository<T extends BaseEntity> {
  /// Fetches an entity by ID.
  Future<Either<Failure, T>> getById(UniqueId id);

  /// Saves or updates an entity.
  Future<Either<Failure, void>> save(T entity);

  /// Deletes an entity.
  Future<Either<Failure, void>> delete(UniqueId id);
}
