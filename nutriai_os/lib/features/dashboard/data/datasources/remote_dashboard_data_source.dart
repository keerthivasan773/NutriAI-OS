import '../../../../core/network/api_client.dart';
import '../dtos/dashboard_dto.dart';
import '../mock/mock_dashboard_service.dart';

abstract class RemoteDashboardDataSource {
  Future<DashboardDTO> fetchDashboard();
}

class RemoteDashboardDataSourceImpl implements RemoteDashboardDataSource {
  RemoteDashboardDataSourceImpl(this._apiClient);

  final ApiClient _apiClient;
  static const String _endpoint = '/dashboard';

  @override
  Future<DashboardDTO> fetchDashboard() async {
    final response = await _apiClient.get<Map<String, dynamic>>(_endpoint);
    return DashboardDTO.fromJson(response.data!);
  }
}

class MockRemoteDashboardDataSourceImpl implements RemoteDashboardDataSource {
  MockRemoteDashboardDataSourceImpl(this._service);

  final MockDashboardService _service;

  @override
  Future<DashboardDTO> fetchDashboard() async {
    return _service.fetchDashboard();
  }
}
