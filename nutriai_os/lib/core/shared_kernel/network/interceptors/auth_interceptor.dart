import 'package:dio/dio.dart';

/// Intercepts requests to inject authentication tokens.
class AuthInterceptor extends Interceptor {
  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    // TODO: Inject token from TokenManager here when implemented.
    // final token = await tokenManager.getToken();
    // if (token != null) {
    //   options.headers['Authorization'] = 'Bearer $token';
    // }
    return handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    // TODO: Handle 401 Unauthorized for token refresh here.
    return handler.next(err);
  }
}
