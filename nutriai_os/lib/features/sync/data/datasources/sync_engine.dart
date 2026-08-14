import 'dart:async';
import 'dart:math';
import 'package:dio/dio.dart';
import '../../../../core/network/api_client.dart';
import 'mutation_queue_data_source.dart';
import '../../domain/entities/queued_mutation.dart';

enum SyncStatus {
  idle,
  syncing,
  synced,
  offline,
  authRequired,
  failed,
}

class SyncEngineState {
  const SyncEngineState({
    required this.status,
    required this.pendingCount,
    required this.failedCount,
    this.lastSyncTime,
    this.lastErrorMessage,
  });

  final SyncStatus status;
  final int pendingCount;
  final int failedCount;
  final DateTime? lastSyncTime;
  final String? lastErrorMessage;

  SyncEngineState copyWith({
    SyncStatus? status,
    int? pendingCount,
    int? failedCount,
    DateTime? lastSyncTime,
    String? lastErrorMessage,
  }) {
    return SyncEngineState(
      status: status ?? this.status,
      pendingCount: pendingCount ?? this.pendingCount,
      failedCount: failedCount ?? this.failedCount,
      lastSyncTime: lastSyncTime ?? this.lastSyncTime,
      lastErrorMessage: lastErrorMessage ?? this.lastErrorMessage,
    );
  }
}

class SyncEngine {
  SyncEngine({
    required MutationQueueDataSource queueDataSource,
    required ApiClient apiClient,
    this.maxRetries = 5,
  })  : _queue = queueDataSource,
        _apiClient = apiClient {
    _updateCounts();
  }

  final MutationQueueDataSource _queue;
  final ApiClient _apiClient;
  final int maxRetries;

  bool _isSyncing = false;
  final _stateController = StreamController<SyncEngineState>.broadcast();
  SyncEngineState _state = const SyncEngineState(
    status: SyncStatus.idle,
    pendingCount: 0,
    failedCount: 0,
  );

  Stream<SyncEngineState> get stateStream => _stateController.stream;
  SyncEngineState get state => _state;

  Future<void> synchronize() async {
    if (_isSyncing) return; // Prevent concurrent sync loops
    _isSyncing = true;
    _setState(_state.copyWith(status: SyncStatus.syncing));

    try {
      final pendingMutations = await _queue.fetchPendingMutations(limit: 20);

      if (pendingMutations.isEmpty) {
        _setState(
          _state.copyWith(
            status: SyncStatus.synced,
            lastSyncTime: DateTime.now(),
          ),
        );
        _isSyncing = false;
        return;
      }

      for (final mutation in pendingMutations) {
        // Check nextRetryAt for backoff
        if (mutation.nextRetryAt != null &&
            mutation.nextRetryAt!.isAfter(DateTime.now())) {
          continue; // Skip until backoff window expires
        }

        await _processMutation(mutation);

        if (_state.status == SyncStatus.authRequired) {
          break; // Stop loop if authentication token expired
        }
      }

      await _updateCounts();

      if (_state.status != SyncStatus.authRequired) {
        _setState(
          _state.copyWith(
            status:
                _state.failedCount > 0 ? SyncStatus.failed : SyncStatus.synced,
            lastSyncTime: DateTime.now(),
          ),
        );
      }
    } catch (e) {
      _setState(
        _state.copyWith(
          status: SyncStatus.failed,
          lastErrorMessage: e.toString(),
        ),
      );
    } finally {
      _isSyncing = false;
    }
  }

  Future<void> _processMutation(QueuedMutation mutation) async {
    await _queue.updateStatus(mutation.id, QueuedMutationStatus.processing);

    try {
      await _apiClient.post<Map<String, dynamic>>(
        mutation.endpoint,
        data: mutation.payload,
        headers: {
          'x-idempotency-key': mutation.idempotencyKey,
        },
      );

      // Success: mark completed
      await _queue.updateStatus(
        mutation.id,
        QueuedMutationStatus.completed,
      );
    } on DioException catch (dioErr) {
      final statusCode = dioErr.response?.statusCode;

      if (statusCode == 401) {
        // Authentication failure: pause sync
        await _queue.updateStatus(
          mutation.id,
          QueuedMutationStatus.authRequired,
          errorCode: 'AUTH_REQUIRED',
          errorMessage: 'Authentication token expired or invalid',
        );
        _setState(_state.copyWith(status: SyncStatus.authRequired));
      } else if (statusCode != null &&
          (statusCode >= 400 &&
              statusCode < 500 &&
              statusCode != 408 &&
              statusCode != 429)) {
        // Permanent client failure (400, 403, 404, 409, etc.)
        await _queue.updateStatus(
          mutation.id,
          QueuedMutationStatus.failed,
          errorCode: 'HTTP_$statusCode',
          errorMessage: dioErr.message ?? 'Permanent HTTP client error',
        );
      } else {
        // Transient error (5xx, timeout, 408, 429, socket) -> Backoff retry
        final nextCount = mutation.retryCount + 1;
        if (nextCount >= maxRetries) {
          await _queue.updateStatus(
            mutation.id,
            QueuedMutationStatus.failed,
            errorCode: 'MAX_RETRIES_EXCEEDED',
            errorMessage: 'Exceeded max retries ($maxRetries)',
          );
        } else {
          final delaySeconds = pow(2, nextCount).toInt(); // 2s, 4s, 8s, 16s...
          final jitter = Random().nextInt(3);
          final nextRetryAt = DateTime.now().add(
            Duration(seconds: min(delaySeconds + jitter, 60)),
          );

          await _queue.scheduleRetry(
            mutation.id,
            nextCount,
            nextRetryAt,
            'TRANSIENT_ERROR',
            dioErr.message ?? 'Network/Server transient failure',
          );
        }
      }
    } catch (err) {
      await _queue.updateStatus(
        mutation.id,
        QueuedMutationStatus.failed,
        errorCode: 'UNEXPECTED_ERROR',
        errorMessage: err.toString(),
      );
    }
  }

  Future<void> _updateCounts() async {
    final pending = await _queue.getPendingCount();
    final failed = await _queue.getFailedCount();
    _setState(_state.copyWith(pendingCount: pending, failedCount: failed));
  }

  void _setState(SyncEngineState newState) {
    _state = newState;
    _stateController.add(_state);
  }

  void dispose() {
    _stateController.close();
  }
}
