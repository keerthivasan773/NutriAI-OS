import 'dart:convert';
import 'package:drift/drift.dart';
import '../../../../core/local_storage/database.dart';
import '../../domain/entities/queued_mutation.dart';

abstract class MutationQueueDataSource {
  Future<QueuedMutation> enqueueMutation({
    required QueuedMutationType mutationType,
    required String endpoint,
    required String method,
    required Map<String, dynamic> payload,
    required String idempotencyKey,
  });

  Future<List<QueuedMutation>> fetchPendingMutations({int limit = 20});
  Future<void> updateStatus(
    int id,
    QueuedMutationStatus status, {
    String? errorCode,
    String? errorMessage,
  });
  Future<void> scheduleRetry(
    int id,
    int nextRetryCount,
    DateTime nextRetryAt,
    String? errorCode,
    String? errorMessage,
  );
  Future<void> cancelMutation(int id);
  Future<void> manualRetryMutation(int id);
  Future<int> getPendingCount();
  Future<int> getFailedCount();
}

class MutationQueueDataSourceImpl implements MutationQueueDataSource {
  MutationQueueDataSourceImpl(this._db);

  final AppDatabase _db;

  @override
  Future<QueuedMutation> enqueueMutation({
    required QueuedMutationType mutationType,
    required String endpoint,
    required String method,
    required Map<String, dynamic> payload,
    required String idempotencyKey,
  }) async {
    final now = DateTime.now();
    final mutationId =
        'mut_${now.millisecondsSinceEpoch}_${idempotencyKey.substring(0, 6)}';

    final entry = MutationQueueTableCompanion.insert(
      mutationId: mutationId,
      mutationType: mutationType.name,
      endpoint: endpoint,
      method: Value(method),
      payload: jsonEncode(payload),
      idempotencyKey: idempotencyKey,
      createdAt: now,
      updatedAt: now,
      status: const Value('PENDING'),
    );

    final id = await _db.into(_db.mutationQueueTable).insert(entry);

    return QueuedMutation(
      id: id,
      mutationId: mutationId,
      mutationType: mutationType,
      endpoint: endpoint,
      method: method,
      payload: payload,
      idempotencyKey: idempotencyKey,
      createdAt: now,
      updatedAt: now,
      retryCount: 0,
      status: QueuedMutationStatus.pending,
    );
  }

  @override
  Future<List<QueuedMutation>> fetchPendingMutations({int limit = 20}) async {
    final query = _db.select(_db.mutationQueueTable)
      ..where((tbl) => tbl.status.equals('PENDING'))
      ..orderBy([
        (tbl) =>
            OrderingTerm(expression: tbl.createdAt, mode: OrderingMode.asc),
      ])
      ..limit(limit);

    final rows = await query.get();

    return rows.map((r) {
      return QueuedMutation(
        id: r.id,
        mutationId: r.mutationId,
        mutationType: _parseMutationType(r.mutationType),
        endpoint: r.endpoint,
        method: r.method,
        payload: jsonDecode(r.payload) as Map<String, dynamic>,
        idempotencyKey: r.idempotencyKey,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        retryCount: r.retryCount,
        nextRetryAt: r.nextRetryAt,
        status: _parseStatus(r.status),
        lastErrorCode: r.lastErrorCode,
        lastErrorMessage: r.lastErrorMessage,
        lastAttemptAt: r.lastAttemptAt,
        completedAt: r.completedAt,
      );
    }).toList();
  }

  @override
  Future<void> updateStatus(
    int id,
    QueuedMutationStatus status, {
    String? errorCode,
    String? errorMessage,
  }) async {
    final now = DateTime.now();
    await (_db.update(_db.mutationQueueTable)
          ..where((tbl) => tbl.id.equals(id)))
        .write(
      MutationQueueTableCompanion(
        status: Value(_statusToString(status)),
        updatedAt: Value(now),
        lastAttemptAt: Value(now),
        lastErrorCode: Value(errorCode),
        lastErrorMessage: Value(errorMessage),
        completedAt:
            Value(status == QueuedMutationStatus.completed ? now : null),
      ),
    );
  }

  @override
  Future<void> scheduleRetry(
    int id,
    int nextRetryCount,
    DateTime nextRetryAt,
    String? errorCode,
    String? errorMessage,
  ) async {
    final now = DateTime.now();
    await (_db.update(_db.mutationQueueTable)
          ..where((tbl) => tbl.id.equals(id)))
        .write(
      MutationQueueTableCompanion(
        status: const Value('PENDING'),
        retryCount: Value(nextRetryCount),
        nextRetryAt: Value(nextRetryAt),
        updatedAt: Value(now),
        lastAttemptAt: Value(now),
        lastErrorCode: Value(errorCode),
        lastErrorMessage: Value(errorMessage),
      ),
    );
  }

  @override
  Future<void> cancelMutation(int id) async {
    await updateStatus(id, QueuedMutationStatus.cancelled);
  }

  @override
  Future<void> manualRetryMutation(int id) async {
    final now = DateTime.now();
    await (_db.update(_db.mutationQueueTable)
          ..where((tbl) => tbl.id.equals(id)))
        .write(
      MutationQueueTableCompanion(
        status: const Value('PENDING'),
        retryCount: const Value(0),
        nextRetryAt: const Value(null),
        updatedAt: Value(now),
      ),
    );
  }

  @override
  Future<int> getPendingCount() async {
    final countExp = _db.mutationQueueTable.id.count();
    final query = _db.selectOnly(_db.mutationQueueTable)
      ..addColumns([countExp])
      ..where(_db.mutationQueueTable.status.equals('PENDING'));
    final result = await query.getSingle();
    return result.read(countExp) ?? 0;
  }

  @override
  Future<int> getFailedCount() async {
    final countExp = _db.mutationQueueTable.id.count();
    final query = _db.selectOnly(_db.mutationQueueTable)
      ..addColumns([countExp])
      ..where(_db.mutationQueueTable.status.equals('FAILED'));
    final result = await query.getSingle();
    return result.read(countExp) ?? 0;
  }

  QueuedMutationType _parseMutationType(String value) {
    return QueuedMutationType.values.firstWhere(
      (e) => e.name == value,
      orElse: () => QueuedMutationType.createMeal,
    );
  }

  QueuedMutationStatus _parseStatus(String value) {
    switch (value) {
      case 'PENDING':
        return QueuedMutationStatus.pending;
      case 'PROCESSING':
        return QueuedMutationStatus.processing;
      case 'COMPLETED':
        return QueuedMutationStatus.completed;
      case 'FAILED':
        return QueuedMutationStatus.failed;
      case 'CANCELLED':
        return QueuedMutationStatus.cancelled;
      case 'AUTH_REQUIRED':
        return QueuedMutationStatus.authRequired;
      default:
        return QueuedMutationStatus.pending;
    }
  }

  String _statusToString(QueuedMutationStatus status) {
    switch (status) {
      case QueuedMutationStatus.pending:
        return 'PENDING';
      case QueuedMutationStatus.processing:
        return 'PROCESSING';
      case QueuedMutationStatus.completed:
        return 'COMPLETED';
      case QueuedMutationStatus.failed:
        return 'FAILED';
      case QueuedMutationStatus.cancelled:
        return 'CANCELLED';
      case QueuedMutationStatus.authRequired:
        return 'AUTH_REQUIRED';
    }
  }
}
