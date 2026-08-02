import 'package:dio/dio.dart';

/// Intercepts network requests and responses for logging purposes.
class LoggingInterceptor extends Interceptor {
  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    // TODO: Forward to LoggerService
    return handler.next(options);
  }

  @override
  void onResponse(Response response, ResponseInterceptorHandler handler) {
    // TODO: Forward to LoggerService
    return handler.next(response);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    // TODO: Forward to LoggerService
    return handler.next(err);
  }
}
