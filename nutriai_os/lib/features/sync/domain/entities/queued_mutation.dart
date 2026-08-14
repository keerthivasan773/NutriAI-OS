enum QueuedMutationStatus {
  pending,
  processing,
  completed,
  failed,
  cancelled,
  authRequired,
}

enum QueuedMutationType {
  createMeal,
  createWater,
  logWorkout,
}

class QueuedMutation {
  const QueuedMutation({
    required this.id,
    required this.mutationId,
    required this.mutationType,
    required this.endpoint,
    required this.method,
    required this.payload,
    required this.idempotencyKey,
    required this.createdAt,
    required this.updatedAt,
    required this.retryCount,
    this.nextRetryAt,
    required this.status,
    this.lastErrorCode,
    this.lastErrorMessage,
    this.lastAttemptAt,
    this.completedAt,
  });

  final int id;
  final String mutationId;
  final QueuedMutationType mutationType;
  final String endpoint;
  final String method;
  final Map<String, dynamic> payload;
  final String idempotencyKey;
  final DateTime createdAt;
  final DateTime updatedAt;
  final int retryCount;
  final DateTime? nextRetryAt;
  final QueuedMutationStatus status;
  final String? lastErrorCode;
  final String? lastErrorMessage;
  final DateTime? lastAttemptAt;
  final DateTime? completedAt;

  QueuedMutation copyWith({
    int? id,
    String? mutationId,
    QueuedMutationType? mutationType,
    String? endpoint,
    String? method,
    Map<String, dynamic>? payload,
    String? idempotencyKey,
    DateTime? createdAt,
    DateTime? updatedAt,
    int? retryCount,
    DateTime? nextRetryAt,
    QueuedMutationStatus? status,
    String? lastErrorCode,
    String? lastErrorMessage,
    DateTime? lastAttemptAt,
    DateTime? completedAt,
  }) {
    return QueuedMutation(
      id: id ?? this.id,
      mutationId: mutationId ?? this.mutationId,
      mutationType: mutationType ?? this.mutationType,
      endpoint: endpoint ?? this.endpoint,
      method: method ?? this.method,
      payload: payload ?? this.payload,
      idempotencyKey: idempotencyKey ?? this.idempotencyKey,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      retryCount: retryCount ?? this.retryCount,
      nextRetryAt: nextRetryAt ?? this.nextRetryAt,
      status: status ?? this.status,
      lastErrorCode: lastErrorCode ?? this.lastErrorCode,
      lastErrorMessage: lastErrorMessage ?? this.lastErrorMessage,
      lastAttemptAt: lastAttemptAt ?? this.lastAttemptAt,
      completedAt: completedAt ?? this.completedAt,
    );
  }
}
