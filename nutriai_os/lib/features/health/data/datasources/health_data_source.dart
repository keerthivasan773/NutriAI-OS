import 'package:flutter/foundation.dart';
import 'package:health/health.dart' hide HealthPlatformType;
import '../../domain/entities/health_activity.dart';

abstract class HealthDataSource {
  Future<HealthPermissionStatus> getPermissionStatus();
  Future<HealthPermissionStatus> requestPermissions();
  Future<int> getSteps({
    required DateTime startDate,
    required DateTime endDate,
  });
  Future<double> getActiveCalories({
    required DateTime startDate,
    required DateTime endDate,
  });
  HealthPlatformType getPlatformType();
}

class HealthDataSourceImpl implements HealthDataSource {
  HealthDataSourceImpl({Health? healthPlugin})
      : _health = healthPlugin ?? Health();

  final Health _health;

  static const List<HealthDataType> _types = [
    HealthDataType.STEPS,
    HealthDataType.ACTIVE_ENERGY_BURNED,
  ];

  static const List<HealthDataAccess> _permissions = [
    HealthDataAccess.READ,
    HealthDataAccess.READ,
  ];

  @override
  HealthPlatformType getPlatformType() {
    if (kIsWeb) return HealthPlatformType.unsupported;
    if (defaultTargetPlatform == TargetPlatform.android) {
      return HealthPlatformType.androidHealthConnect;
    }
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      return HealthPlatformType.iosHealthKit;
    }
    return HealthPlatformType.unsupported;
  }

  @override
  Future<HealthPermissionStatus> getPermissionStatus() async {
    try {
      final platform = getPlatformType();
      if (platform == HealthPlatformType.unsupported) {
        return HealthPermissionStatus.unsupported;
      }

      final hasPermissions = await _health.hasPermissions(
        _types,
        permissions: _permissions,
      );

      if (hasPermissions == true) {
        return HealthPermissionStatus.granted;
      }
      return HealthPermissionStatus.notDetermined;
    } catch (_) {
      return HealthPermissionStatus.denied;
    }
  }

  @override
  Future<HealthPermissionStatus> requestPermissions() async {
    try {
      final platform = getPlatformType();
      if (platform == HealthPlatformType.unsupported) {
        return HealthPermissionStatus.unsupported;
      }

      final authorized = await _health.requestAuthorization(
        _types,
        permissions: _permissions,
      );

      if (authorized) {
        return HealthPermissionStatus.granted;
      }
      return HealthPermissionStatus.denied;
    } catch (_) {
      return HealthPermissionStatus.denied;
    }
  }

  @override
  Future<int> getSteps({
    required DateTime startDate,
    required DateTime endDate,
  }) async {
    try {
      final total = await _health.getTotalStepsInInterval(startDate, endDate);
      return total ?? 0;
    } catch (_) {
      return 0;
    }
  }

  @override
  Future<double> getActiveCalories({
    required DateTime startDate,
    required DateTime endDate,
  }) async {
    try {
      final healthData = await _health.getHealthDataFromTypes(
        types: [HealthDataType.ACTIVE_ENERGY_BURNED],
        startTime: startDate,
        endTime: endDate,
      );

      double totalCalories = 0.0;
      for (final record in healthData) {
        final value = record.value;
        if (value is NumericHealthValue) {
          totalCalories += value.numericValue.toDouble();
        }
      }
      return totalCalories;
    } catch (_) {
      return 0.0;
    }
  }
}

class MockHealthDataSourceImpl implements HealthDataSource {
  MockHealthDataSourceImpl({
    this.initialStatus = HealthPermissionStatus.granted,
    this.mockSteps = 8450,
    this.mockCalories = 420.5,
    this.platformType = HealthPlatformType.androidHealthConnect,
  }) : _status = initialStatus;

  final HealthPermissionStatus initialStatus;
  final int mockSteps;
  final double mockCalories;
  final HealthPlatformType platformType;
  HealthPermissionStatus _status;

  @override
  HealthPlatformType getPlatformType() => platformType;

  @override
  Future<HealthPermissionStatus> getPermissionStatus() async => _status;

  @override
  Future<HealthPermissionStatus> requestPermissions() async {
    if (_status == HealthPermissionStatus.unsupported) {
      return HealthPermissionStatus.unsupported;
    }
    _status = HealthPermissionStatus.granted;
    return _status;
  }

  @override
  Future<int> getSteps({
    required DateTime startDate,
    required DateTime endDate,
  }) async {
    if (_status != HealthPermissionStatus.granted) return 0;
    return mockSteps;
  }

  @override
  Future<double> getActiveCalories({
    required DateTime startDate,
    required DateTime endDate,
  }) async {
    if (_status != HealthPermissionStatus.granted) return 0.0;
    return mockCalories;
  }
}
