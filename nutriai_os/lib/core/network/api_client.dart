import 'package:dio/dio.dart';

class ApiClient {
  ApiClient(this._dio);

  final Dio _dio;

  String _resolvePath(String path) {
    if (path.startsWith('/api/v1/')) {
      return path;
    }
    try {
      if (_dio.options.baseUrl.endsWith('/api/v1') && path.startsWith('/')) {
        return '/api/v1$path';
      }
    } catch (_) {
      // In test scenarios where MockDio.options is not stubbed
    }
    return path;
  }

  /// Performs a GET request.
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    Duration? receiveTimeout,
  }) async {
    return _dio.get<T>(
      _resolvePath(path),
      queryParameters: queryParameters,
      options: Options(
        headers: headers,
        extra: extra,
        receiveTimeout: receiveTimeout,
      ),
    );
  }

  /// Performs a POST request.
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    Duration? receiveTimeout,
  }) async {
    return _dio.post<T>(
      _resolvePath(path),
      data: data,
      queryParameters: queryParameters,
      options: Options(
        headers: headers,
        extra: extra,
        receiveTimeout: receiveTimeout,
      ),
    );
  }

  /// Performs a PUT request.
  Future<Response<T>> put<T>(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    Duration? receiveTimeout,
  }) async {
    return _dio.put<T>(
      _resolvePath(path),
      data: data,
      queryParameters: queryParameters,
      options: Options(
        headers: headers,
        extra: extra,
        receiveTimeout: receiveTimeout,
      ),
    );
  }

  /// Performs a PATCH request.
  Future<Response<T>> patch<T>(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    Duration? receiveTimeout,
  }) async {
    return _dio.patch<T>(
      _resolvePath(path),
      data: data,
      queryParameters: queryParameters,
      options: Options(
        headers: headers,
        extra: extra,
        receiveTimeout: receiveTimeout,
      ),
    );
  }

  /// Performs a DELETE request.
  Future<Response<T>> delete<T>(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    Duration? receiveTimeout,
  }) async {
    return _dio.delete<T>(
      _resolvePath(path),
      data: data,
      queryParameters: queryParameters,
      options: Options(
        headers: headers,
        extra: extra,
        receiveTimeout: receiveTimeout,
      ),
    );
  }
}
