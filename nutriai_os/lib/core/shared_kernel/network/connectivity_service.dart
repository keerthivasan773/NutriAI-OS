abstract class ConnectivityService {
  /// Returns a stream of connectivity changes.
  Stream<bool> get onConnectivityChanged;

  /// Checks if the device is currently connected to the internet.
  Future<bool> get isConnected;
}

/// Default implementation of ConnectivityService assuming online state.
class AlwaysOnlineConnectivityService implements ConnectivityService {
  const AlwaysOnlineConnectivityService();

  @override
  Stream<bool> get onConnectivityChanged => Stream.value(true);

  @override
  Future<bool> get isConnected async => true;
}

