/// Interface for monitoring application performance.
abstract class PerformanceMonitor {
  /// Start a performance trace.
  void startTrace(String name);

  /// Stop a performance trace.
  void stopTrace(String name);
}

/// Default implementation of PerformanceMonitor.
class DefaultPerformanceMonitor implements PerformanceMonitor {
  @override
  void startTrace(String name) {
    // TODO: Implement performance tracing start
  }

  @override
  void stopTrace(String name) {
    // TODO: Implement performance tracing stop
  }
}
