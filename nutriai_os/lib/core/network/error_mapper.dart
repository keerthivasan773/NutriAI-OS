import 'package:dio/dio.dart';
import '../shared_kernel/domain/exceptions.dart';

class ErrorMapper {
  /// Maps a [DioException] to an appropriate [AppException].
  static AppException mapDioException(DioException error) {
    switch (error.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
        return const NetworkException(
          'Connection timed out. Please check your internet and try again.',
          code: 'timeout',
        );
      case DioExceptionType.badCertificate:
        return const NetworkException(
          'Secure connection failed.',
          code: 'bad_certificate',
        );
      case DioExceptionType.connectionError:
        return const NetworkException(
          'Failed to connect to the server. Please check your internet connection.',
          code: 'connection_error',
        );
      case DioExceptionType.cancel:
        return const NetworkException(
          'Request was cancelled.',
          code: 'cancelled',
        );
      case DioExceptionType.badResponse:
        return _mapBadResponse(error.response);
      case DioExceptionType.unknown:
      default:
        return const ServerException(
          'An unexpected error occurred.',
          code: 'unknown',
        );
    }
  }

  static AppException _mapBadResponse(Response? response) {
    if (response == null) {
      return const ServerException(
        'Received empty response from server.',
        code: 'empty_response',
      );
    }

    final statusCode = response.statusCode;

    // Attempt to extract a message and error code from response body
    String? serverMessage;
    String? serverErrorCode;

    if (response.data is Map<String, dynamic>) {
      final data = response.data as Map<String, dynamic>;

      if (data['error'] is Map<String, dynamic>) {
        final errObj = data['error'] as Map<String, dynamic>;
        serverErrorCode = errObj['code']?.toString();
        final rawMsg = errObj['message'];
        if (rawMsg is List) {
          serverMessage = rawMsg.join(', ');
        } else if (rawMsg != null) {
          serverMessage = rawMsg.toString();
        }
      } else if (data['message'] != null) {
        final rawMsg = data['message'];
        if (rawMsg is List) {
          serverMessage = rawMsg.join(', ');
        } else {
          serverMessage = rawMsg.toString();
        }
      }
    }

    switch (statusCode) {
      case 400:
        return ServerException(
          serverMessage ?? 'Bad Request. Please verify the submitted data.',
          code: serverErrorCode ?? '400',
        );
      case 401:
        return ServerException(
          serverMessage ?? 'Unauthorized. Please login again.',
          code: serverErrorCode ?? '401',
        );
      case 403:
        return ServerException(
          serverMessage ??
              'Forbidden. You do not have permission to perform this action.',
          code: serverErrorCode ?? '403',
        );
      case 404:
        return ServerException(
          serverMessage ?? 'Resource not found.',
          code: serverErrorCode ?? '404',
        );
      case 409:
        return ServerException(
          serverMessage ??
              'Conflict. The resource already exists or there is a state conflict.',
          code: serverErrorCode ?? '409',
        );
      case 429:
        return ServerException(
          serverMessage ?? 'Too many requests. Please try again later.',
          code: serverErrorCode ?? '429',
        );
      case 500:
      case 502:
      case 503:
      case 504:
        return ServerException(
          serverMessage ?? 'Internal server error. Please try again later.',
          code: serverErrorCode ?? statusCode.toString(),
        );
      default:
        return ServerException(
          serverMessage ?? 'Received invalid status code: $statusCode',
          code: serverErrorCode ?? statusCode?.toString() ?? 'unknown_status',
        );
    }
  }

  /// Wraps a function that returns a Future, catching any DioExceptions
  /// and throwing the mapped AppException.
  static Future<T> guard<T>(Future<T> Function() computation) async {
    try {
      return await computation();
    } on DioException catch (e) {
      throw mapDioException(e);
    } catch (e) {
      throw ServerException(
        'An unexpected error occurred: $e',
        code: 'unexpected',
      );
    }
  }
}
