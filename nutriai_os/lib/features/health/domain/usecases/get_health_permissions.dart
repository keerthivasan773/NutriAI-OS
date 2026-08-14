import '../entities/health_activity.dart';
import '../repositories/health_repository.dart';

class GetHealthPermissions {
  GetHealthPermissions(this._repository);

  final HealthRepository _repository;

  Future<HealthPermissionStatus> call() {
    return _repository.getPermissionStatus();
  }
}
