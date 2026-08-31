import 'package:meta/meta.dart';

enum Environment {
  mock,
  dev,
  staging,
  prod,
}

class NetworkConfig {
  static const String _envString = String.fromEnvironment(
    'API_ENVIRONMENT',
    defaultValue: 'mock',
  );

  static const String _baseUrlString = String.fromEnvironment('API_BASE_URL');

  @visibleForTesting
  static Environment parseEnvironment(String env) {
    switch (env.toLowerCase()) {
      case 'mock':
        return Environment.mock;
      case 'dev':
      case 'development':
        return Environment.dev;
      case 'stg':
      case 'staging':
        return Environment.staging;
      case 'prod':
      case 'production':
        return Environment.prod;
      default:
        // Safe default fallback
        return Environment.mock;
    }
  }

  @visibleForTesting
  static String resolveBaseUrl(Environment env, String configuredUrl) {
    if (configuredUrl.isNotEmpty) {
      return configuredUrl;
    }

    // Default fallbacks if no URL is provided but environment is specified
    switch (env) {
      case Environment.mock:
        return 'https://api.mock-nutriai.local';
      case Environment.dev:
        return 'http://localhost:3000/api/v1';
      case Environment.staging:
        return 'https://staging-api.nutriai.com/api/v1';
      case Environment.prod:
        return 'https://api.nutriai.com/api/v1';
    }
  }

  static Environment get environment => parseEnvironment(_envString);

  static bool get isMock => environment == Environment.mock;
  static bool get isDevelopment => environment == Environment.dev;
  static bool get isStaging => environment == Environment.staging;
  static bool get isProduction => environment == Environment.prod;

  static String get baseUrl => resolveBaseUrl(environment, _baseUrlString);

  /// Global timeout for connection.
  static const int connectTimeoutMs = int.fromEnvironment(
    'API_CONNECT_TIMEOUT_MS',
    defaultValue: 60000,
  );

  /// Global timeout for receiving data.
  static const int receiveTimeoutMs = int.fromEnvironment(
    'API_RECEIVE_TIMEOUT_MS',
    defaultValue: 60000,
  );
}
