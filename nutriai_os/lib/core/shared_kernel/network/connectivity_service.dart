/// Interface for checking connectivity status.
abstract class ConnectivityService {
  /// Returns a stream of connectivity changes.
  Stream<bool> get onConnectivityChanged;

  /// Checks if the device is currently connected to the internet.
  Future<bool> get isConnected;
}
