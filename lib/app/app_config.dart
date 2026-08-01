/// Enum representing the current environment of the application.
enum Environment { dev, staging, prod }

/// Configuration class for environment-specific variables.
class AppConfig {
  /// The current environment.
  final Environment environment;

  /// The base URL for the API.
  final String apiBaseUrl;

  const AppConfig({
    required this.environment,
    required this.apiBaseUrl,
  });

  /// Factory for creating the development configuration.
  factory AppConfig.dev() {
    return const AppConfig(
      environment: Environment.dev,
      apiBaseUrl: 'https://dev.api.nutriai.com',
    );
  }

  /// Factory for creating the production configuration.
  factory AppConfig.prod() {
    return const AppConfig(
      environment: Environment.prod,
      apiBaseUrl: 'https://api.nutriai.com',
    );
  }
}
