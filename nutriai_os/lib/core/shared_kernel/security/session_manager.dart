/// Manages the user session lifecycle.
abstract class SessionManager {
  Future<void> startSession();
  Future<void> endSession();
  Future<bool> get isActive;
}
