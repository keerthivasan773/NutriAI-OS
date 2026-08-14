import 'package:flutter_test/flutter_test.dart';
import 'package:dio/dio.dart';
import 'package:nutriai_os/core/network/error_mapper.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';

void main() {
  group('ErrorMapper Tests', () {
    test('Maps connectionTimeout to NetworkException', () {
      final dioError = DioException(
        requestOptions: RequestOptions(path: ''),
        type: DioExceptionType.connectionTimeout,
      );

      final result = ErrorMapper.mapDioException(dioError);
      expect(result, isA<NetworkException>());
      expect(result.code, 'timeout');
    });

    test('Maps connectionError to NetworkException', () {
      final dioError = DioException(
        requestOptions: RequestOptions(path: ''),
        type: DioExceptionType.connectionError,
      );

      final result = ErrorMapper.mapDioException(dioError);
      expect(result, isA<NetworkException>());
      expect(result.code, 'connection_error');
    });

    test('Maps 401 Unauthorized to ServerException with 401 code', () {
      final dioError = DioException(
        requestOptions: RequestOptions(path: ''),
        type: DioExceptionType.badResponse,
        response: Response(
          requestOptions: RequestOptions(path: ''),
          statusCode: 401,
          data: {'message': 'Invalid credentials'},
        ),
      );

      final result = ErrorMapper.mapDioException(dioError);
      expect(result, isA<ServerException>());
      expect(result.code, '401');
      expect((result as ServerException).message, 'Invalid credentials');
    });

    test('Maps 404 Not Found to ServerException with 404 code', () {
      final dioError = DioException(
        requestOptions: RequestOptions(path: ''),
        type: DioExceptionType.badResponse,
        response: Response(
          requestOptions: RequestOptions(path: ''),
          statusCode: 404,
        ),
      );

      final result = ErrorMapper.mapDioException(dioError);
      expect(result, isA<ServerException>());
      expect(result.code, '404');
    });

    test('Maps 500 Internal Server Error to ServerException', () {
      final dioError = DioException(
        requestOptions: RequestOptions(path: ''),
        type: DioExceptionType.badResponse,
        response: Response(
          requestOptions: RequestOptions(path: ''),
          statusCode: 500,
        ),
      );

      final result = ErrorMapper.mapDioException(dioError);
      expect(result, isA<ServerException>());
      expect(result.code, '500');
    });

    test('Maps unknown error to ServerException', () {
      final dioError = DioException(
        requestOptions: RequestOptions(path: ''),
        type: DioExceptionType.unknown,
      );

      final result = ErrorMapper.mapDioException(dioError);
      expect(result, isA<ServerException>());
      expect(result.code, 'unknown');
    });
  });
}
