import 'connectivity_service.dart';

/// Abstraction over network information.
abstract class NetworkInfo {
  /// True if the device has an active internet connection.
  Future<bool> get isConnected;
}

/// Implementation of NetworkInfo relying on [ConnectivityService].
class NetworkInfoImpl implements NetworkInfo {
  final ConnectivityService _connectivityService;

  const NetworkInfoImpl(this._connectivityService);

  @override
  Future<bool> get isConnected => _connectivityService.isConnected;
}
