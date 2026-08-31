import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/entities/dashboard_entity.dart';
import '../../domain/repositories/dashboard_repository.dart';
import '../datasources/remote_dashboard_data_source.dart';
import '../mappers/dashboard_mapper.dart';

class DashboardRepositoryImpl implements DashboardRepository {
  DashboardRepositoryImpl({required this.remoteDataSource});
  final RemoteDashboardDataSource remoteDataSource;

  @override
  Future<Either<AppException, DashboardEntity>> fetchDashboard() async {
    try {
      final dto = await remoteDataSource.fetchDashboard();
      final entity = DashboardMapper.toEntity(dto);
      return Right(entity);
    } on AppException catch (e) {
      return Left(e);
    } catch (e) {
      return Left(ServerException('Failed to fetch dashboard: $e'));
    }
  }
}
