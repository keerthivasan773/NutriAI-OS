import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nutriai_os/core/network/network_config.dart';
import 'package:nutriai_os/core/network/network_providers.dart';
import 'package:nutriai_os/features/auth/presentation/providers/auth_providers.dart';
import 'package:nutriai_os/features/auth/data/datasources/remote_authentication_data_source.dart';
import 'package:nutriai_os/features/auth/data/mock/mock_auth_service.dart';
import 'package:nutriai_os/features/nutrition/presentation/providers/nutrition_providers.dart';
import 'package:nutriai_os/features/nutrition/data/datasources/remote_nutrition_data_source.dart';
import 'package:nutriai_os/features/workout/presentation/providers/workout_providers.dart';
import 'package:nutriai_os/features/workout/data/datasources/remote_workout_data_source.dart';
import 'package:nutriai_os/core/network/auth_interceptor.dart';

void main() {
  group('NetworkConfig Environment Parsing', () {
    test('Default environment falls back to mock', () {
      expect(NetworkConfig.parseEnvironment(''), Environment.mock);
    });

    test('MOCK environment parses correctly', () {
      expect(NetworkConfig.parseEnvironment('mock'), Environment.mock);
      expect(NetworkConfig.parseEnvironment('MOCK'), Environment.mock);
    });

    test('DEV environment parses correctly', () {
      expect(NetworkConfig.parseEnvironment('dev'), Environment.dev);
      expect(NetworkConfig.parseEnvironment('development'), Environment.dev);
    });

    test('STAGING environment parses correctly', () {
      expect(NetworkConfig.parseEnvironment('stg'), Environment.staging);
      expect(NetworkConfig.parseEnvironment('staging'), Environment.staging);
    });

    test('PRODUCTION environment parses correctly', () {
      expect(NetworkConfig.parseEnvironment('prod'), Environment.prod);
      expect(NetworkConfig.parseEnvironment('production'), Environment.prod);
    });

    test('Invalid environment falls back to mock', () {
      expect(NetworkConfig.parseEnvironment('invalid_env'), Environment.mock);
      expect(NetworkConfig.parseEnvironment('123'), Environment.mock);
    });
  });

  group('NetworkConfig Base URL Resolution', () {
    test('Missing API_BASE_URL resolves to correct defaults', () {
      expect(
        NetworkConfig.resolveBaseUrl(Environment.mock, ''),
        'https://api.mock-nutriai.local',
      );
      expect(
        NetworkConfig.resolveBaseUrl(Environment.dev, ''),
        'http://localhost:3000/api/v1',
      );
      expect(
        NetworkConfig.resolveBaseUrl(Environment.staging, ''),
        'https://staging-api.nutriai.com/api/v1',
      );
      expect(
        NetworkConfig.resolveBaseUrl(Environment.prod, ''),
        'https://api.nutriai.com/api/v1',
      );
    });

    test('Provided API_BASE_URL overrides defaults', () {
      expect(
        NetworkConfig.resolveBaseUrl(Environment.dev, 'https://custom.local'),
        'https://custom.local',
      );
    });
  });

  group('Provider Resolution & API Client', () {
    test('Dio client receives the configured base URL', () {
      final container = ProviderContainer(
        overrides: [
          coreAccessTokenProvider.overrideWithValue(MockAccessTokenProvider()),
        ],
      );
      final dio = container.read(dioProvider);

      final expectedUrl = NetworkConfig.baseUrl;
      expect(dio.options.baseUrl, expectedUrl);
    });

    test('Mock provider resolution', () {
      // Since tests run without explicit --dart-define by default,
      // NetworkConfig.isMock should be true in a default flutter test run.
      // If run with a different flag, this test validates whatever is currently set,
      // but we can assert the logic that the provider type matches the flag.
      final container = ProviderContainer();
      final authDataSource = container.read(remoteAuthDataSourceProvider);
      final nutritionDataSource =
          container.read(remoteNutritionDataSourceProvider);
      final workoutDataSource = container.read(remoteWorkoutDataSourceProvider);

      if (NetworkConfig.isMock) {
        expect(authDataSource, isA<MockAuthService>());
        expect(nutritionDataSource, isA<MockRemoteNutritionDataSourceImpl>());
        expect(workoutDataSource, isA<MockRemoteWorkoutDataSourceImpl>());
      } else {
        expect(authDataSource, isA<RemoteAuthenticationDataSourceImpl>());
        expect(nutritionDataSource, isA<RemoteNutritionDataSourceImpl>());
        expect(workoutDataSource, isA<RemoteWorkoutDataSourceImpl>());
      }
    });
  });
}

class MockAccessTokenProvider implements AccessTokenProvider {
  @override
  Future<String?> getAccessToken() async => 'mock_token';

  @override
  Future<bool> refreshToken() async => true;

  @override
  Future<void> clearTokens() async {}
}
