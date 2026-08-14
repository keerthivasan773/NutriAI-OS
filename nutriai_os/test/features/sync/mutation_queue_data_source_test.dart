import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/core/local_storage/database.dart';
import 'package:nutriai_os/features/sync/data/datasources/mutation_queue_data_source.dart';
import 'package:nutriai_os/features/sync/domain/entities/queued_mutation.dart';

void main() {
  group('MutationQueueDataSource Tests', () {
    late AppDatabase db;
    late MutationQueueDataSourceImpl dataSource;

    setUp(() {
      db = AppDatabase.forTesting(NativeDatabase.memory());
      dataSource = MutationQueueDataSourceImpl(db);
    });

    tearDown(() async {
      await db.close();
    });

    test('enqueueMutation inserts item into Drift with stable idempotency key',
        () async {
      final mutation = await dataSource.enqueueMutation(
        mutationType: QueuedMutationType.createMeal,
        endpoint: '/api/v1/nutrition/meals',
        method: 'POST',
        payload: {'mealType': 'BREAKFAST'},
        idempotencyKey: 'idemp-uuid-123',
      );

      expect(mutation.id, equals(1));
      expect(mutation.mutationType, equals(QueuedMutationType.createMeal));
      expect(mutation.idempotencyKey, equals('idemp-uuid-123'));
      expect(mutation.status, equals(QueuedMutationStatus.pending));

      final pending = await dataSource.fetchPendingMutations();
      expect(pending.length, equals(1));
      expect(pending[0].payload['mealType'], equals('BREAKFAST'));
    });

    test('updateStatus changes mutation status to completed', () async {
      final mutation = await dataSource.enqueueMutation(
        mutationType: QueuedMutationType.createWater,
        endpoint: '/api/v1/nutrition/water',
        method: 'POST',
        payload: {'amount': 500},
        idempotencyKey: 'idemp-water-456',
      );

      await dataSource.updateStatus(
        mutation.id,
        QueuedMutationStatus.completed,
      );

      final pending = await dataSource.fetchPendingMutations();
      expect(pending.isEmpty, isTrue);
    });

    test('scheduleRetry updates retry count and backoff timestamp', () async {
      final mutation = await dataSource.enqueueMutation(
        mutationType: QueuedMutationType.logWorkout,
        endpoint: '/api/v1/workouts/log',
        method: 'POST',
        payload: {'name': 'Push Day'},
        idempotencyKey: 'idemp-workout-789',
      );

      final retryAt = DateTime.now().add(const Duration(seconds: 4));
      await dataSource.scheduleRetry(
        mutation.id,
        1,
        retryAt,
        'NETWORK_TIMEOUT',
        'Request timed out',
      );

      final pending = await dataSource.fetchPendingMutations();
      expect(pending.length, equals(1));
      expect(pending[0].retryCount, equals(1));
      expect(pending[0].nextRetryAt, isNotNull);
    });

    test('cancelMutation sets status to cancelled', () async {
      final mutation = await dataSource.enqueueMutation(
        mutationType: QueuedMutationType.createMeal,
        endpoint: '/api/v1/nutrition/meals',
        method: 'POST',
        payload: {'mealType': 'LUNCH'},
        idempotencyKey: 'idemp-cancel-101',
      );

      await dataSource.cancelMutation(mutation.id);

      final pending = await dataSource.fetchPendingMutations();
      expect(pending.isEmpty, isTrue);
    });
  });
}
