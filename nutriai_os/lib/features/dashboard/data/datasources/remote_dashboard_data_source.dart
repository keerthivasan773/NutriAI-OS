import '../dtos/dashboard_dto.dart';
import '../mock/mock_dashboard_service.dart';

abstract class RemoteDashboardDataSource {
  Future<DashboardDTO> fetchDashboard();
}

class RemoteDashboardDataSourceImpl implements RemoteDashboardDataSource {
  // Hardcoded to mock for this milestone

  RemoteDashboardDataSourceImpl(this.mockService);
  final MockDashboardService mockService;

  @override
  Future<DashboardDTO> fetchDashboard() async {
    return mockService.fetchDashboard();
  }
}
