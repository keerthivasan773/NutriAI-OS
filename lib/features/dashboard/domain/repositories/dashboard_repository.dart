import 'package:fpdart/fpdart.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../entities/dashboard_entity.dart';

abstract class DashboardRepository {
  Future<Either<AppException, DashboardEntity>> fetchDashboard();
}
