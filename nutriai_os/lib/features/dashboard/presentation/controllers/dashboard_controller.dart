import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/shared_kernel/domain/use_case.dart';
import '../../application/usecases/get_dashboard_usecase.dart';
import '../../application/usecases/refresh_dashboard_usecase.dart';
import '../mappers/dashboard_view_model_mapper.dart';
import 'dashboard_state.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/entities/dashboard_entity.dart';

class DashboardController extends StateNotifier<DashboardState> {
  DashboardController({
    required GetDashboardUseCase getDashboardUseCase,
    required RefreshDashboardUseCase refreshDashboardUseCase,
  })  : _getDashboardUseCase = getDashboardUseCase,
        _refreshDashboardUseCase = refreshDashboardUseCase,
        super(const DashboardState.initial());
  final GetDashboardUseCase _getDashboardUseCase;
  final RefreshDashboardUseCase _refreshDashboardUseCase;

  Future<void> load() async {
    state = const DashboardState.loading();
    final result = await _getDashboardUseCase(const NoParams());

    result.fold((AppException error) => state = DashboardState.error(error),
        (DashboardEntity entity) {
      if (entity.metrics.isEmpty &&
          entity.goals.isEmpty &&
          entity.dailyProgress == null) {
        state = const DashboardState.empty();
      } else {
        final vm = DashboardViewModelMapper.mapToViewModel(entity);
        state = DashboardState.loaded(vm);
      }
    });
  }

  Future<void> refresh() async {
    final currentData = state.maybeWhen(
      loaded: (data) => data,
      refreshing: (data) => data,
      orElse: () => null,
    );

    if (currentData != null) {
      state = DashboardState.refreshing(currentData);
    } else {
      state = const DashboardState.loading();
    }

    final result = await _refreshDashboardUseCase(const NoParams());

    result.fold(
      (AppException error) =>
          state = DashboardState.error(error), // Reverts to error on fail
      (DashboardEntity entity) {
        if (entity.metrics.isEmpty &&
            entity.goals.isEmpty &&
            entity.dailyProgress == null) {
          state = const DashboardState.empty();
        } else {
          final vm = DashboardViewModelMapper.mapToViewModel(entity);
          state = DashboardState.loaded(vm);
        }
      },
    );
  }
}
