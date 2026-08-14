import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'api_client.dart';
import 'auth_interceptor.dart';
import 'network_config.dart';

/// Provider for the access token provider required by the interceptor.
/// Must be overridden by the authentication feature at the application root.
final coreAccessTokenProvider = Provider<AccessTokenProvider>(
  (ref) => throw UnimplementedError('Must be overridden by Auth feature'),
);

/// Provides the base [Dio] instance configured with interceptors and base options.
final dioProvider = Provider<Dio>((ref) {
  final dio = Dio(
    BaseOptions(
      baseUrl: NetworkConfig.baseUrl,
      connectTimeout:
          const Duration(milliseconds: NetworkConfig.connectTimeoutMs),
      receiveTimeout:
          const Duration(milliseconds: NetworkConfig.receiveTimeoutMs),
      contentType: 'application/json',
    ),
  );

  final tokenProvider = ref.read(coreAccessTokenProvider);
  dio.interceptors.add(AuthInterceptor(tokenProvider, dio));

  // Add logging interceptor for non-production environments
  if (NetworkConfig.environment != Environment.prod) {
    dio.interceptors.add(
      LogInterceptor(
        requestBody: true,
        responseBody: true,
        requestHeader: false,
        responseHeader: false,
      ),
    );
  }

  return dio;
});

/// Provides the [ApiClient] which wraps Dio to perform clean network requests.
final apiClientProvider = Provider<ApiClient>((ref) {
  final dio = ref.watch(dioProvider);
  return ApiClient(dio);
});
