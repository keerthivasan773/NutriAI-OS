# Networking Architecture

This document describes the networking architecture for NutriAI OS.

## Overview
The networking layer sits in `lib/core/network` and acts as the central boundary for all HTTP communication. It abstracts the underlying HTTP client (`Dio`) from the rest of the application, ensuring that feature modules (e.g., Nutrition, Workout, Auth) remain completely agnostic to the underlying networking implementation.

## Components (IMPLEMENTED - Milestone 1)

### `ApiClient`
The `ApiClient` wraps the `Dio` instance and provides generic HTTP methods (`get`, `post`, `put`, `patch`, `delete`). Feature data sources (e.g., `RemoteNutritionDataSource`) depend on `ApiClient` rather than `Dio` directly, preventing configuration leakage.

### `NetworkConfig`
Contains global network settings, such as `baseUrl`, timeouts, and environment strings. Configuration is injected at compile time using `--dart-define` (e.g., `--dart-define=API_BASE_URL=https://api.example.com`). This ensures no secrets or production URLs are hardcoded in the source code.

### `ErrorMapper`
A centralized error handling class that catches `DioException` and maps it to the project's existing `AppException` hierarchy (`NetworkException`, `ServerException`, etc.). The mapped exceptions are returned as `Left` inside the `Either` monad by the repositories, ensuring the Domain and Presentation layers never interact with raw HTTP errors.

### `AuthInterceptor` (M1 Boundary)
An interceptor designed to fetch access tokens via the `AccessTokenProvider` and inject them as `Authorization: Bearer <token>` headers into outbound requests. In M1, it operates securely with a dummy provider. 

## Providers
The layer exposes two Riverpod providers:
- `dioProvider`: Configures the base Dio instance with interceptors and base options.
- `apiClientProvider`: Exposes the feature-agnostic `ApiClient`.

## Future Components (PLANNED - Milestone 2)
The following are planned for Sprint 5 Milestone 2:
- **Authentication & Secure Storage**: Integrating `flutter_secure_storage` to persist tokens safely.
- **Concurrency-Safe Token Refresh**: The `AuthInterceptor` will handle 401 Unauthorized responses by pausing concurrent requests, attempting a refresh, and retrying the queued requests with the new token.
- **Logout Flows**: Proper handling of forced logouts if a refresh token fails or expires.
