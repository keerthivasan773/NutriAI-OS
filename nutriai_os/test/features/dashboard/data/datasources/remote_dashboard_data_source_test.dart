import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:dio/dio.dart';
import 'package:nutriai_os/core/network/api_client.dart';
import 'package:nutriai_os/features/dashboard/data/datasources/remote_dashboard_data_source.dart';
import 'package:nutriai_os/features/dashboard/data/mock/mock_dashboard_service.dart';

class MockApiClient extends Mock implements ApiClient {}

class MockDashboardServiceMock extends Mock implements MockDashboardService {}

void main() {
  late MockApiClient mockApiClient;
  late RemoteDashboardDataSourceImpl remoteDataSource;

  setUp(() {
    mockApiClient = MockApiClient();
    remoteDataSource = RemoteDashboardDataSourceImpl(mockApiClient);
  });

  group('RemoteDashboardDataSourceImpl Tests', () {
    test('fetchDashboard calls GET /dashboard and parses response successfully',
        () async {
      final mockResponse = Response<Map<String, dynamic>>(
        data: {
          'data': {
            'userName': 'Live User',
            'avatarUrl': 'https://example.com/live.png',
            'dailyProgress': {
              'caloriesConsumed': 1800,
              'caloriesGoal': 2400,
            },
            'metrics': <dynamic>[],
            'goals': <dynamic>[],
            'weeklySummary': {
              'summaryText': 'Great week!',
            },
          },
        },
        statusCode: 200,
        requestOptions: RequestOptions(path: '/dashboard'),
      );

      when(() => mockApiClient.get<Map<String, dynamic>>('/dashboard'))
          .thenAnswer((_) async => mockResponse);

      final result = await remoteDataSource.fetchDashboard();

      expect(result.userName, 'Live User');
      expect(result.dailyProgress?.caloriesConsumed, 1800.0);
      expect(result.dailyProgress?.caloriesGoal, 2400.0);
      expect(result.weeklySummary.summaryText, 'Great week!');
      verify(() => mockApiClient.get<Map<String, dynamic>>('/dashboard'))
          .called(1);
    });

    test('fetchDashboard propagates exceptions thrown by ApiClient', () async {
      when(() => mockApiClient.get<Map<String, dynamic>>('/dashboard')).thenThrow(
        DioException(
          requestOptions: RequestOptions(path: '/dashboard'),
          type: DioExceptionType.connectionTimeout,
        ),
      );

      expect(
        () => remoteDataSource.fetchDashboard(),
        throwsA(isA<DioException>()),
      );
    });
  });

  group('MockRemoteDashboardDataSourceImpl Tests', () {
    test('delegates fetchDashboard to MockDashboardService', () async {
      final service = MockDashboardService();
      final mockDataSource = MockRemoteDashboardDataSourceImpl(service);

      final result = await mockDataSource.fetchDashboard();

      expect(result.userName, 'Alex');
      expect(result.metrics.isNotEmpty, true);
    });
  });
}
