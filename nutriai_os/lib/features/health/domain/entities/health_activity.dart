enum HealthPermissionStatus {
  granted,
  denied,
  notDetermined,
  unsupported,
}

enum HealthPlatformType {
  androidHealthConnect,
  iosHealthKit,
  unsupported,
}

class HealthActivitySummary {
  const HealthActivitySummary({
    required this.date,
    required this.steps,
    required this.activeCalories,
    required this.source,
    required this.permissionStatus,
    required this.platformType,
  });

  final DateTime date;
  final int steps;
  final double activeCalories;
  final String source;
  final HealthPermissionStatus permissionStatus;
  final HealthPlatformType platformType;

  HealthActivitySummary copyWith({
    DateTime? date,
    int? steps,
    double? activeCalories,
    String? source,
    HealthPermissionStatus? permissionStatus,
    HealthPlatformType? platformType,
  }) {
    return HealthActivitySummary(
      date: date ?? this.date,
      steps: steps ?? this.steps,
      activeCalories: activeCalories ?? this.activeCalories,
      source: source ?? this.source,
      permissionStatus: permissionStatus ?? this.permissionStatus,
      platformType: platformType ?? this.platformType,
    );
  }
}
