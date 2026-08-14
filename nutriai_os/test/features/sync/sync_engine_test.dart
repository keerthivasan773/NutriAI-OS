import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:dio/dio.dart';
import 'package:nutriai_os/core/local_storage/database.dart';
import 'package:nutriai_os/core/network/api_client.dart';
import 'package:nutriai_os/features/sync/data/datasources/mutation_queue_data_source.dart';
import 'package:nutriai_os/features/sync/domain/entities/queued_mutation.dart';
import 'package:nutriai_os/features/sync/data/datasources/sync_engine.dart';

class MockApiClient extends Mock implements ApiClient {}

void main() {
  setUpAll(() {
    registerFallbackValue(Options());
  });

  group('SyncEngine Tests', () {
    late AppDatabase db;
    late MutationQueueDataSourceImpl dataSource;
    late MockApiClient mockApiClient;
    late SyncEngine syncEngine;

    setUp(() {
      db = AppDatabase.forTesting(NativeDatabase.memory());
      dataSource = MutationQueueDataSourceImpl(db);
      mockApiClient = MockApiClient();
      syncEngine = SyncEngine(
        queueDataSource: dataSource,
        apiClient: mockApiClient,
        maxRetries: 3,
      );
    });

    tearDown(() async {
      syncEngine.dispose();
      await db.close();
    });

    test(
        'synchronize processes pending mutation and marks completed on success',
        () async {
      await dataSource.enqueueMutation(
        mutationType: QueuedMutationType.createMeal,
        endpoint: '/api/v1/nutrition/meals',
        method: 'POST',
        payload: {'mealType': 'BREAKFAST'},
        idempotencyKey: 'sync-key-1',
      );

      when(
        () => mockApiClient.post<Map<String, dynamic>>(
          any(),
          data: any(named: 'data'),
          headers: any(named: 'headers'),
        ),
      ).thenAnswer(
        (_) async => Response(
          requestOptions: RequestOptions(path: '/api/v1/nutrition/meals'),
          statusCode: 201,
          data: {'id': 'meal-uuid-1'},
        ),
      );

      await syncEngine.synchronize();

      final pending = await dataSource.fetchPendingMutations();
      expect(pending.isEmpty, isTrue);
      expect(syncEngine.state.status, equals(SyncStatus.synced));
    });

    test('synchronize marks AUTH_REQUIRED on 401 response', () async {
      await dataSource.enqueueMutation(
        mutationType: QueuedMutationType.createWater,
        endpoint: '/api/v1/nutrition/water',
        method: 'POST',
        payload: {'amount': 250},
        idempotencyKey: 'sync-key-401',
      );

      when(
        () => mockApiClient.post<Map<String, dynamic>>(
          any(),
          data: any(named: 'data'),
          headers: any(named: 'headers'),
        ),
      ).thenThrow(
        DioException(
          requestOptions: RequestOptions(path: '/api/v1/nutrition/water'),
          response: Response(
            requestOptions: RequestOptions(path: '/api/v1/nutrition/water'),
            statusCode: 401,
          ),
        ),
      );

      await syncEngine.synchronize();

      expect(syncEngine.state.status, equals(SyncStatus.authRequired));
    });

    test('synchronize schedules retry on transient 500 server error', () async {
      await dataSource.enqueueMutation(
        mutationType: QueuedMutationType.logWorkout,
        endpoint: '/api/v1/workouts/log',
        method: 'POST',
        payload: {'name': 'Leg Day'},
        idempotencyKey: 'sync-key-500',
      );

      when(
        () => mockApiClient.post<Map<String, dynamic>>(
          any(),
          data: any(named: 'data'),
          headers: any(named: 'headers'),
        ),
      ).thenThrow(
        DioException(
          requestOptions: RequestOptions(path: '/api/v1/workouts/log'),
          response: Response(
            requestOptions: RequestOptions(path: '/api/v1/workouts/log'),
            statusCode: 500,
          ),
        ),
      );

      await syncEngine.synchronize();

      final pending = await dataSource.fetchPendingMutations();
      expect(pending.length, equals(1));
      expect(pending[0].retryCount, equals(1));
    });
  });
}
