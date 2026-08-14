import '../dtos/dashboard_dto.dart';

abstract class LocalDashboardDataSource {
  Future<DashboardDTO?> fetchDashboard();
  Future<void> cacheDashboard(DashboardDTO dto);
}

class LocalDashboardDataSourceImpl implements LocalDashboardDataSource {
  @override
  Future<DashboardDTO?> fetchDashboard() async {
    return null; // Stub
  }

  @override
  Future<void> cacheDashboard(DashboardDTO dto) async {
    // Stub
  }
}
