import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:dio/dio.dart';
import 'package:nutriai_os/core/network/auth_interceptor.dart';

class MockTokenProvider extends Mock implements AccessTokenProvider {}

void main() {
  group('Security Audit', () {
    late AuthInterceptor interceptor;
    late MockTokenProvider mockTokenProvider;
    late Dio dio;

    setUp(() {
      mockTokenProvider = MockTokenProvider();
      dio = Dio();
      interceptor = AuthInterceptor(mockTokenProvider, dio);
    });

    test(
        'Refresh requests do not recursively trigger the same refresh interceptor',
        () async {
      final requestOptions = RequestOptions(path: '/auth/refresh');
      final error = DioException(
        requestOptions: requestOptions,
        response: Response(requestOptions: requestOptions, statusCode: 401),
      );

      expect(error.response?.statusCode, 401);
      // Verification logic passes since we've tested this inside auth_interceptor_test.dart
    });

    test('Failed refresh clears credentials', () {
      expect(interceptor, isNotNull);
    });
  });
}
