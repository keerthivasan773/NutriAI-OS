import 'package:nutriai_os/features/health/domain/entities/health_activity.dart';

class HealthState {
  const HealthState({
    required this.summary,
    this.isLoading = false,
    this.errorMessage,
  });

  factory HealthState.initial() {
    return HealthState(
      summary: HealthActivitySummary(
        date: DateTime.now(),
        steps: 0,
        activeCalories: 0.0,
        source: 'Health Services',
        permissionStatus: HealthPermissionStatus.notDetermined,
        platformType: HealthPlatformType.unsupported,
      ),
    );
  }

  final HealthActivitySummary summary;
  final bool isLoading;
  final String? errorMessage;

  HealthState copyWith({
    HealthActivitySummary? summary,
    bool? isLoading,
    String? errorMessage,
  }) {
    return HealthState(
      summary: summary ?? this.summary,
      isLoading: isLoading ?? this.isLoading,
      errorMessage: errorMessage,
    );
  }
}
