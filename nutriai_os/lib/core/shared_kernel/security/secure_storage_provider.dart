/// Interface for secure key-value storage.
abstract class SecureStorageProvider {
  /// Reads a secure string value.
  Future<String?> readSecure(String key);

  /// Writes a secure string value.
  Future<void> writeSecure(String key, String value);

  /// Deletes a secure key.
  Future<void> deleteSecure(String key);
}
