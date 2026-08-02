import 'package:fpdart/fpdart.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../../../core/shared_kernel/domain/use_case.dart';
import '../domain/entities/dashboard_entity.dart';
import '../domain/repositories/dashboard_repository.dart';

class GetDashboardUseCase implements UseCase<DashboardEntity, NoParams> {
  final DashboardRepository repository;

  GetDashboardUseCase(this.repository);

  @override
  Future<Either<AppException, DashboardEntity>> call(NoParams params) {
    return repository.fetchDashboard();
  }
}
