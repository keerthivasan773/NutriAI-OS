import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../data/datasources/health_data_source.dart';
import '../data/repositories/health_repository_impl.dart';
import '../domain/repositories/health_repository.dart';
import 'health_controller.dart';
import 'health_state.dart';

final healthDataSourceProvider = Provider<HealthDataSource>((ref) {
  return HealthDataSourceImpl();
});

final healthRepositoryProvider = Provider<HealthRepository>((ref) {
  final dataSource = ref.watch(healthDataSourceProvider);
  return HealthRepositoryImpl(dataSource: dataSource);
});

final healthControllerProvider =
    StateNotifierProvider<HealthController, HealthState>((ref) {
  final repository = ref.watch(healthRepositoryProvider);
  return HealthController(repository);
});
