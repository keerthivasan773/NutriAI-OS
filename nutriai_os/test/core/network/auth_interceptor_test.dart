import 'package:flutter_test/flutter_test.dart';
import 'package:dio/dio.dart';
import 'package:nutriai_os/core/network/auth_interceptor.dart';

class MockTokenProvider implements AccessTokenProvider {
  MockTokenProvider(this.token);
  String? token;
  int refreshCallCount = 0;
  bool shouldRefreshSucceed = true;
  Duration? refreshDelay;

  @override
  Future<String?> getAccessToken() async => token;

  @override
  Future<void> clearTokens() async {
    token = null;
  }

  @override
  Future<bool> refreshToken() async {
    if (refreshDelay != null) {
      await Future.delayed(refreshDelay!);
    }
    refreshCallCount++;
    if (shouldRefreshSucceed) {
      token = 'new-token';
      return true;
    }
    return false;
  }
}

void main() {
  group('AuthInterceptor Tests (M1 Boundary)', () {
    final dio = Dio();

    test('Injects Authorization header when token is present', () async {
      final interceptor = AuthInterceptor(MockTokenProvider('fake-token'), dio);
      final options = RequestOptions(path: '/test', extra: <String, dynamic>{});
      final handler = RequestInterceptorHandler();

      interceptor.onRequest(options, handler);

      // Wait a microtask to allow async onRequest to complete
      await Future.delayed(Duration.zero);

      expect(options.headers['Authorization'], 'Bearer fake-token');
    });

    test('Does not inject Authorization header when token is null', () async {
      final interceptor = AuthInterceptor(MockTokenProvider(null), dio);
      final options = RequestOptions(path: '/test', extra: <String, dynamic>{});
      final handler = RequestInterceptorHandler();

      interceptor.onRequest(options, handler);

      await Future.delayed(Duration.zero);

      expect(options.headers.containsKey('Authorization'), isFalse);
    });

    test('Does not inject Authorization header when token is empty', () async {
      final interceptor = AuthInterceptor(MockTokenProvider(''), dio);
      final options = RequestOptions(path: '/test', extra: <String, dynamic>{});
      final handler = RequestInterceptorHandler();

      interceptor.onRequest(options, handler);

      await Future.delayed(Duration.zero);

      expect(options.headers.containsKey('Authorization'), isFalse);
    });

    test('Preserves other unrelated headers', () async {
      final interceptor = AuthInterceptor(MockTokenProvider('token'), dio);
      final options = RequestOptions(
        path: '/test',
        headers: {'Custom-Header': 'CustomValue'},
        extra: <String, dynamic>{},
      );
      final handler = RequestInterceptorHandler();

      interceptor.onRequest(options, handler);

      await Future.delayed(Duration.zero);

      expect(options.headers['Custom-Header'], 'CustomValue');
      expect(options.headers['Authorization'], 'Bearer token');
    });
    group('401 Refresh Logic', () {
      late Dio dio;
      late MockTokenProvider tokenProvider;
      late AuthInterceptor interceptor;

      setUp(() {
        dio = Dio();
        tokenProvider = MockTokenProvider('old-token');
        interceptor = AuthInterceptor(tokenProvider, dio);
        // Intercept dio fetches to return success to simulate successful retry
        dio.httpClientAdapter = _SuccessAdapter();
      });

      test('Concurrent 401s trigger exactly one refresh and all retry',
          () async {
        // Slow down refresh to allow concurrency to build up
        tokenProvider.refreshDelay = const Duration(milliseconds: 50);

        final handler1 = _MockErrorHandler();
        final handler2 = _MockErrorHandler();
        final handler3 = _MockErrorHandler();

        final err1 = DioException(
          requestOptions:
              RequestOptions(path: '/1', extra: <String, dynamic>{}),
          response: Response(
            requestOptions: RequestOptions(path: '/1'),
            statusCode: 401,
          ),
        );
        final err2 = DioException(
          requestOptions:
              RequestOptions(path: '/2', extra: <String, dynamic>{}),
          response: Response(
            requestOptions: RequestOptions(path: '/2'),
            statusCode: 401,
          ),
        );
        final err3 = DioException(
          requestOptions:
              RequestOptions(path: '/3', extra: <String, dynamic>{}),
          response: Response(
            requestOptions: RequestOptions(path: '/3'),
            statusCode: 401,
          ),
        );

        // Fire them simultaneously
        interceptor.onError(err1, handler1);
        interceptor.onError(err2, handler2);
        interceptor.onError(err3, handler3);

        // Wait enough time for refresh and retries to finish
        await Future.delayed(const Duration(milliseconds: 150));

        // Assert exactly ONE refresh happened
        expect(tokenProvider.refreshCallCount, 1);
        expect(tokenProvider.token, 'new-token');

        // All 3 should be resolved
        expect(handler1.resolved, isTrue);
        expect(handler2.resolved, isTrue);
        expect(handler3.resolved, isTrue);
      });

      test('Refresh failure clears tokens and fails queued requests', () async {
        tokenProvider.shouldRefreshSucceed = false;

        final handler1 = _MockErrorHandler();
        final handler2 = _MockErrorHandler();

        final err1 = DioException(
          requestOptions:
              RequestOptions(path: '/1', extra: <String, dynamic>{}),
          response: Response(
            requestOptions: RequestOptions(path: '/1'),
            statusCode: 401,
          ),
        );
        final err2 = DioException(
          requestOptions:
              RequestOptions(path: '/2', extra: <String, dynamic>{}),
          response: Response(
            requestOptions: RequestOptions(path: '/2'),
            statusCode: 401,
          ),
        );

        interceptor.onError(err1, handler1);
        interceptor.onError(err2, handler2);

        await Future.delayed(const Duration(milliseconds: 50));

        expect(tokenProvider.refreshCallCount, 1);
        expect(tokenProvider.token, isNull); // token cleared

        // Handlers should call next(err) instead of resolve
        expect(handler1.failed, isTrue);
        expect(handler2.failed, isTrue);
      });

      test('Retry protection prevents infinite loops', () async {
        final handler = _MockErrorHandler();

        final err = DioException(
          requestOptions: RequestOptions(path: '/1', extra: {'retryCount': 1}),
          response: Response(
            requestOptions: RequestOptions(path: '/1'),
            statusCode: 401,
          ),
        );

        interceptor.onError(err, handler);
        await Future.delayed(const Duration(milliseconds: 10));

        // Should immediately fail without refreshing
        expect(tokenProvider.refreshCallCount, 0);
        expect(handler.failed, isTrue);
      });
    });
  });
}

class _MockErrorHandler extends ErrorInterceptorHandler {
  bool resolved = false;
  bool failed = false;

  @override
  void next(DioException err) {
    failed = true;
  }

  @override
  void reject(
    DioException error, [
    bool callFollowingErrorInterceptor = false,
  ]) {}

  @override
  void resolve(
    Response<dynamic> response, [
    bool callFollowingResponseInterceptor = false,
  ]) {
    resolved = true;
  }
}

class _SuccessAdapter implements HttpClientAdapter {
  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    return ResponseBody.fromString(
      '',
      200,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}
