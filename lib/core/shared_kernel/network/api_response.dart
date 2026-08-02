/// Standardized API Response model.
class ApiResponse<T> {
  /// Status of the response.
  final bool isSuccess;

  /// The response data.
  final T? data;

  /// The error message if any.
  final String? errorMessage;

  const ApiResponse._({required this.isSuccess, this.data, this.errorMessage});

  /// Factory for a successful response.
  factory ApiResponse.success(T data) {
    return ApiResponse._(isSuccess: true, data: data);
  }

  /// Factory for an error response.
  factory ApiResponse.error(String message) {
    return ApiResponse._(isSuccess: false, errorMessage: message);
  }
}
