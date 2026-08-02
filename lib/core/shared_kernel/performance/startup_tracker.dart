/// Tracks application startup time and metrics.
abstract class StartupTracker {
  void markAppLaunch();
  void markFrameworkReady();
  void markFirstFrame();
}
