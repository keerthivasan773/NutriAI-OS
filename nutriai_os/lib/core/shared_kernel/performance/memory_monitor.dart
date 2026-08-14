/// Monitors application memory usage.
abstract class MemoryMonitor {
  Future<double> getCurrentMemoryUsageMB();
  void startPeriodicLogging();
}
