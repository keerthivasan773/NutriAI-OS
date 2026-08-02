/// A generic Result class to encapsulate successful data or an error.
class Result<T> {
  final T? _data;
  final Exception? _error;
  final bool isSuccess;

  const Result.success(this._data)
      : isSuccess = true,
        _error = null;

  const Result.failure(this._error)
      : isSuccess = false,
        _data = null;

  T get data {
    if (!isSuccess) throw Exception('Cannot get data from a failure result');
    return _data as T;
  }

  Exception get error {
    if (isSuccess) throw Exception('Cannot get error from a success result');
    return _error!;
  }
}
