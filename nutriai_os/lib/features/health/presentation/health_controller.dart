import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nutriai_os/features/health/domain/entities/health_activity.dart';
import 'package:nutriai_os/features/health/domain/repositories/health_repository.dart';
import 'health_state.dart';

class HealthController extends StateNotifier<HealthState> {
  HealthController(this._repository) : super(HealthState.initial()) {
    loadDailySummary();
  }

  final HealthRepository _repository;

  Future<void> loadDailySummary({DateTime? date}) async {
    state = state.copyWith(isLoading: true, errorMessage: null);
    try {
      final targetDate = date ?? DateTime.now();
      final summary = await _repository.getDailySummary(targetDate);
      state = state.copyWith(summary: summary, isLoading: false);
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: 'Failed to load health activity: ${e.toString()}',
      );
    }
  }

  Future<void> requestPermissions() async {
    state = state.copyWith(isLoading: true, errorMessage: null);
    try {
      final status = await _repository.requestPermissions();
      if (status == HealthPermissionStatus.granted) {
        await loadDailySummary();
      } else {
        final updatedSummary = state.summary.copyWith(permissionStatus: status);
        state = state.copyWith(summary: updatedSummary, isLoading: false);
      }
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: 'Permission request failed: ${e.toString()}',
      );
    }
  }
}
