import 'dart:async';
import 'package:dio/dio.dart';

/// Abstraction for providing and refreshing an access token for the [AuthInterceptor].
abstract class AccessTokenProvider {
  Future<String?> getAccessToken();
  Future<void> clearTokens();
  Future<bool> refreshToken();
}

class AuthInterceptor extends Interceptor {
  AuthInterceptor(this._tokenProvider, this._dio);

  final AccessTokenProvider _tokenProvider;
  final Dio _dio;

  bool _isRefreshing = false;
  final List<void Function(bool success)> _requestQueue = [];

  @override
  void onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    // If the request explicitly bypasses auth, do not attach token.
    if (options.extra['requiresAuth'] == false) {
      return handler.next(options);
    }

    final token = await _tokenProvider.getAccessToken();
    if (token != null && token.isNotEmpty) {
      options.headers['Authorization'] = 'Bearer $token';
    }

    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    final options = err.requestOptions;

    // Check if error is 401 and auth was not bypassed
    if (err.response?.statusCode == 401 &&
        options.extra['requiresAuth'] != false) {
      final retryCount = options.extra['retryCount'] as int? ?? 0;

      // Prevent infinite retries
      if (retryCount >= 1) {
        return handler.next(err);
      }

      // If already refreshing, wait in queue
      if (_isRefreshing) {
        final completer = Completer<bool>();
        _requestQueue.add((success) => completer.complete(success));
        final success = await completer.future;

        if (success) {
          try {
            final response = await _retryRequest(options);
            return handler.resolve(response);
          } on DioException catch (e) {
            return handler.next(e);
          } catch (e) {
            return handler.next(err);
          }
        } else {
          return handler.next(err);
        }
      }

      // Start refresh
      _isRefreshing = true;
      final refreshSuccess = await _tokenProvider.refreshToken();
      _isRefreshing = false;

      if (refreshSuccess) {
        // Resolve queue
        for (final callback in _requestQueue) {
          callback(true);
        }
        _requestQueue.clear();

        // Retry current request
        try {
          final response = await _retryRequest(options);
          return handler.resolve(response);
        } on DioException catch (e) {
          return handler.next(e);
        } catch (e) {
          return handler.next(err);
        }
      } else {
        // Refresh failed: clear tokens, fail all
        await _tokenProvider.clearTokens();
        for (final callback in _requestQueue) {
          callback(false);
        }
        _requestQueue.clear();
        return handler.next(err);
      }
    }

    // Pass through other errors
    return handler.next(err);
  }

  Future<Response<dynamic>> _retryRequest(RequestOptions requestOptions) async {
    final token = await _tokenProvider.getAccessToken();
    final headers = Map<String, dynamic>.from(requestOptions.headers);
    if (token != null) {
      headers['Authorization'] = 'Bearer $token';
    }

    final extra = Map<String, dynamic>.from(requestOptions.extra);
    final currentRetryCount = extra['retryCount'] as int? ?? 0;
    extra['retryCount'] = currentRetryCount + 1;

    return _dio.fetch<dynamic>(
      requestOptions.copyWith(
        headers: headers,
        extra: extra,
      ),
    );
  }
}
