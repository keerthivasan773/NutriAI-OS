import 'package:dio/dio.dart';
import 'api_response.dart';

/// High-level API client for making HTTP requests.
abstract class ApiClient {
  /// Makes a GET request.
  Future<ApiResponse<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  });

  /// Makes a POST request.
  Future<ApiResponse<T>> post<T>(String path, {dynamic data});

  /// Makes a PUT request.
  Future<ApiResponse<T>> put<T>(String path, {dynamic data});

  /// Makes a DELETE request.
  Future<ApiResponse<T>> delete<T>(String path);
}

/// Implementation of [ApiClient] using Dio.
class DioApiClient implements ApiClient {
  const DioApiClient(this._dio);
  final Dio _dio;

  @override
  Future<ApiResponse<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    try {
      final response = await _dio.get(path, queryParameters: queryParameters);
      return ApiResponse.success(response.data);
    } catch (e) {
      return ApiResponse.error(e.toString());
    }
  }

  @override
  Future<ApiResponse<T>> post<T>(String path, {dynamic data}) async {
    try {
      final response = await _dio.post(path, data: data);
      return ApiResponse.success(response.data);
    } catch (e) {
      return ApiResponse.error(e.toString());
    }
  }

  @override
  Future<ApiResponse<T>> put<T>(String path, {dynamic data}) async {
    try {
      final response = await _dio.put(path, data: data);
      return ApiResponse.success(response.data);
    } catch (e) {
      return ApiResponse.error(e.toString());
    }
  }

  @override
  Future<ApiResponse<T>> delete<T>(String path) async {
    try {
      final response = await _dio.delete(path);
      return ApiResponse.success(response.data);
    } catch (e) {
      return ApiResponse.error(e.toString());
    }
  }
}
