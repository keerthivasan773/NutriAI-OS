import 'package:dio/dio.dart';

/// Intercepts failed requests and applies retry logic.
class RetryInterceptor extends Interceptor {
  RetryInterceptor({required this.dio});
  final Dio dio;

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    // TODO: Implement backoff and retry strategy for specific status codes (e.g., 503, 408)
    return handler.next(err);
  }
}
