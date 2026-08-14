/// Interface for local persistent storage.
abstract class LocalStorageProvider {
  /// Reads a string value from local storage.
  Future<String?> readString(String key);

  /// Writes a string value to local storage.
  Future<void> writeString(String key, String value);

  /// Removes a key from local storage.
  Future<void> delete(String key);

  /// Clears all local storage.
  Future<void> clear();
}
