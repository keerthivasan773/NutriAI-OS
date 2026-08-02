import 'package:fpdart/fpdart.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/entities/dashboard_entity.dart';
import '../../domain/repositories/dashboard_repository.dart';
import '../datasources/remote_dashboard_data_source.dart';
import '../mappers/dashboard_mapper.dart';

class DashboardRepositoryImpl implements DashboardRepository {
  final RemoteDashboardDataSource remoteDataSource;

  DashboardRepositoryImpl({required this.remoteDataSource});

  @override
  Future<Either<AppException, DashboardEntity>> fetchDashboard() async {
    try {
      final dto = await remoteDataSource.fetchDashboard();
      final entity = DashboardMapper.toEntity(dto);
      return right(entity);
    } catch (e) {
      return left(AppException('Failed to fetch dashboard: $e'));
    }
  }
}
