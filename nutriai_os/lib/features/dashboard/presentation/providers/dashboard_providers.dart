import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/mock/mock_dashboard_service.dart';
import '../../data/datasources/remote_dashboard_data_source.dart';
import '../../data/repositories/dashboard_repository_impl.dart';
import '../../domain/repositories/dashboard_repository.dart';
import '../../application/usecases/get_dashboard_usecase.dart';
import '../../application/usecases/refresh_dashboard_usecase.dart';
import '../controllers/dashboard_controller.dart';
import '../controllers/dashboard_state.dart';

import '../../../../core/network/network_config.dart';
import '../../../../core/network/network_providers.dart';

// Service
final mockDashboardServiceProvider = Provider((ref) => MockDashboardService());

// Data Source
final remoteDashboardDataSourceProvider = Provider<RemoteDashboardDataSource>((
  ref,
) {
  if (NetworkConfig.isMock) {
    return MockRemoteDashboardDataSourceImpl(
      ref.watch(mockDashboardServiceProvider),
    );
  }
  return RemoteDashboardDataSourceImpl(ref.watch(apiClientProvider));
});

// Repository
final dashboardRepositoryProvider = Provider<DashboardRepository>((ref) {
  return DashboardRepositoryImpl(
    remoteDataSource: ref.watch(remoteDashboardDataSourceProvider),
  );
});

// Use Cases
final getDashboardUseCaseProvider = Provider((ref) {
  return GetDashboardUseCase(ref.watch(dashboardRepositoryProvider));
});

final refreshDashboardUseCaseProvider = Provider((ref) {
  return RefreshDashboardUseCase(ref.watch(dashboardRepositoryProvider));
});

// Controller
final dashboardControllerProvider =
    StateNotifierProvider<DashboardController, DashboardState>((ref) {
  return DashboardController(
    getDashboardUseCase: ref.watch(getDashboardUseCaseProvider),
    refreshDashboardUseCase: ref.watch(refreshDashboardUseCaseProvider),
  )..load();
});
