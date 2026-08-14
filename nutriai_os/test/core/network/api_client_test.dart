import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:dio/dio.dart';
import 'package:nutriai_os/core/network/api_client.dart';

class MockDio extends Mock implements Dio {}

void main() {
  late MockDio mockDio;
  late ApiClient apiClient;

  setUp(() {
    mockDio = MockDio();
    apiClient = ApiClient(mockDio);
    registerFallbackValue(Options());
  });

  group('ApiClient Tests', () {
    test('GET request calls dio.get with correct parameters', () async {
      final response = Response(
        requestOptions: RequestOptions(path: '/test'),
        data: {'success': true},
        statusCode: 200,
      );

      when(
        () => mockDio.get<dynamic>(
          any(),
          queryParameters: any(named: 'queryParameters'),
          options: any(named: 'options'),
        ),
      ).thenAnswer((_) async => response);

      final result = await apiClient.get<dynamic>(
        '/test',
        queryParameters: {'q': '1'},
        headers: {'Custom': 'Header'},
      );

      expect(result.statusCode, 200);
      expect(result.data['success'], true);

      verify(
        () => mockDio.get<dynamic>(
          '/test',
          queryParameters: {'q': '1'},
          options: any(named: 'options', that: isA<Options>()),
        ),
      ).called(1);
    });

    test('POST request calls dio.post with correct parameters', () async {
      final response = Response(
        requestOptions: RequestOptions(path: '/test'),
        data: {'created': true},
        statusCode: 201,
      );

      when(
        () => mockDio.post<dynamic>(
          any(),
          data: any(named: 'data'),
          queryParameters: any(named: 'queryParameters'),
          options: any(named: 'options'),
        ),
      ).thenAnswer((_) async => response);

      final result = await apiClient.post<dynamic>(
        '/test',
        data: {'name': 'test'},
      );

      expect(result.statusCode, 201);
      expect(result.data['created'], true);

      verify(
        () => mockDio.post<dynamic>(
          '/test',
          data: {'name': 'test'},
          queryParameters: null,
          options: any(named: 'options', that: isA<Options>()),
        ),
      ).called(1);
    });

    test('PUT request calls dio.put with correct parameters', () async {
      final response = Response(
        requestOptions: RequestOptions(path: '/test'),
        data: {'updated': true},
        statusCode: 200,
      );

      when(
        () => mockDio.put<dynamic>(
          any(),
          data: any(named: 'data'),
          queryParameters: any(named: 'queryParameters'),
          options: any(named: 'options'),
        ),
      ).thenAnswer((_) async => response);

      final result = await apiClient.put<dynamic>(
        '/test',
        data: {'name': 'updated'},
      );

      expect(result.statusCode, 200);

      verify(
        () => mockDio.put<dynamic>(
          '/test',
          data: {'name': 'updated'},
          queryParameters: null,
          options: any(named: 'options'),
        ),
      ).called(1);
    });

    test('PATCH request calls dio.patch with correct parameters', () async {
      final response = Response(
        requestOptions: RequestOptions(path: '/test'),
        data: {'patched': true},
        statusCode: 200,
      );

      when(
        () => mockDio.patch<dynamic>(
          any(),
          data: any(named: 'data'),
          queryParameters: any(named: 'queryParameters'),
          options: any(named: 'options'),
        ),
      ).thenAnswer((_) async => response);

      final result = await apiClient.patch<dynamic>(
        '/test',
        data: {'name': 'patched'},
      );

      expect(result.statusCode, 200);

      verify(
        () => mockDio.patch<dynamic>(
          '/test',
          data: {'name': 'patched'},
          queryParameters: null,
          options: any(named: 'options'),
        ),
      ).called(1);
    });

    test('DELETE request calls dio.delete with correct parameters', () async {
      final response = Response(
        requestOptions: RequestOptions(path: '/test'),
        data: {'deleted': true},
        statusCode: 200,
      );

      when(
        () => mockDio.delete<dynamic>(
          any(),
          data: any(named: 'data'),
          queryParameters: any(named: 'queryParameters'),
          options: any(named: 'options'),
        ),
      ).thenAnswer((_) async => response);

      final result = await apiClient.delete<dynamic>(
        '/test',
      );

      expect(result.statusCode, 200);

      verify(
        () => mockDio.delete<dynamic>(
          '/test',
          data: null,
          queryParameters: null,
          options: any(named: 'options'),
        ),
      ).called(1);
    });
  });
}
