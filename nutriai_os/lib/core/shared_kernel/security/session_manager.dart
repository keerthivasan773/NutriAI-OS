abstract class SessionManager {
  Future<void> startSession();
  Future<void> endSession();
  Future<bool> get isActive;
}

/// Default implementation of SessionManager.
class DefaultSessionManager implements SessionManager {
  DefaultSessionManager({
    required this.checkActive,
    required this.clearSession,
  });

  final Future<bool> Function() checkActive;
  final Future<void> Function() clearSession;

  @override
  Future<void> startSession() async {}

  @override
  Future<void> endSession() => clearSession();

  @override
  Future<bool> get isActive => checkActive();
}

