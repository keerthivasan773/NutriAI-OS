import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../controllers/authentication_controller.dart';
import '../controllers/authentication_state.dart';
import '../guards/auth_guards.dart';
import '../../application/usecases/login_usecase.dart';
import '../../application/usecases/logout_usecase.dart';
import '../../application/usecases/register_usecase.dart';
import '../../application/usecases/restore_session_usecase.dart';
import '../../application/usecases/refresh_session_usecase.dart';
import '../../application/coordinators/session_coordinator.dart';
import '../../domain/repositories/authentication_repository.dart';
import '../../data/repositories/authentication_repository_impl.dart';
import '../../data/datasources/remote_authentication_data_source.dart';
import '../../data/datasources/local_authentication_data_source.dart';
import '../../data/mock/mock_auth_service.dart';
import '../../../../core/shared_kernel/security/token_manager.dart';
import '../../../../core/shared_kernel/security/session_manager.dart';
import '../../../../core/shared_kernel/network/network_info.dart';
import '../../../../core/shared_kernel/logging/logger_service.dart';
import '../../../../core/network/network_providers.dart';
import '../../../../core/network/network_config.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../../infrastructure/auth_token_storage.dart';
import '../../infrastructure/secure_auth_token_storage.dart';
import '../../infrastructure/interceptor_token_provider.dart';
import '../../../../core/network/auth_interceptor.dart';

import '../../../../core/shared_kernel/network/connectivity_service.dart';

// Mocks & Infrastructure (In a real app, these core providers would live in core/)
final tokenManagerProvider = Provider<TokenManager>((ref) {
  final storage = ref.read(authTokenStorageProvider);
  return DefaultTokenManager(
    readToken: () => storage.readAccessToken(),
    writeToken: (token) => storage.saveTokens(accessToken: token),
    deleteToken: () => storage.clearTokens(),
  );
});

final sessionManagerProvider = Provider<SessionManager>((ref) {
  final storage = ref.read(authTokenStorageProvider);
  return DefaultSessionManager(
    checkActive: () async {
      final token = await storage.readAccessToken();
      return token != null && token.isNotEmpty;
    },
    clearSession: () => storage.clearTokens(),
  );
});

final networkInfoProvider = Provider<NetworkInfo>((ref) {
  return const NetworkInfoImpl(AlwaysOnlineConnectivityService());
});

final loggerServiceProvider = Provider<LoggerService>((ref) {
  return DefaultLoggerService();
});


final flutterSecureStorageProvider = Provider<FlutterSecureStorage>((ref) {
  return const FlutterSecureStorage();
});

final authTokenStorageProvider = Provider<AuthTokenStorage>((ref) {
  return SecureAuthTokenStorage(ref.read(flutterSecureStorageProvider));
});

final interceptorTokenProvider = Provider<AccessTokenProvider>((ref) {
  return InterceptorTokenProvider(
    ref.read(authTokenStorageProvider),
    () => ref.read(authRepositoryProvider),
  );
});

// Data Layer
final mockAuthServiceProvider = Provider<MockAuthService>(
  (ref) => MockAuthService(),
);

final remoteAuthDataSourceProvider = Provider<RemoteAuthenticationDataSource>((
  ref,
) {
  if (NetworkConfig.isMock) {
    return ref.read(mockAuthServiceProvider);
  }
  return RemoteAuthenticationDataSourceImpl(ref.read(apiClientProvider));
});

final localAuthDataSourceProvider = Provider<LocalAuthenticationDataSource>((
  ref,
) {
  return LocalAuthenticationDataSourceImpl(ref.read(authTokenStorageProvider));
});

final authRepositoryProvider = Provider<AuthenticationRepository>((ref) {
  return AuthenticationRepositoryImpl(
    remoteDataSource: ref.read(remoteAuthDataSourceProvider),
    localDataSource: ref.read(localAuthDataSourceProvider),
    networkInfo: ref.read(networkInfoProvider),
    logger: ref.read(loggerServiceProvider),
  );
});

// Use Cases
final loginUseCaseProvider = Provider<LoginUseCase>(
  (ref) => LoginUseCase(ref.read(authRepositoryProvider)),
);
final registerUseCaseProvider = Provider<RegisterUseCase>(
  (ref) => RegisterUseCase(ref.read(authRepositoryProvider)),
);
final logoutUseCaseProvider = Provider<LogoutUseCase>(
  (ref) => LogoutUseCase(ref.read(authRepositoryProvider)),
);
final restoreSessionUseCaseProvider = Provider<RestoreSessionUseCase>(
  (ref) => RestoreSessionUseCase(ref.read(authRepositoryProvider)),
);
final refreshSessionUseCaseProvider = Provider<RefreshSessionUseCase>(
  (ref) => RefreshSessionUseCase(ref.read(authRepositoryProvider)),
);

// Coordinators
final sessionCoordinatorProvider = Provider<SessionCoordinator>((ref) {
  return SessionCoordinator(
    restoreSessionUseCase: ref.read(restoreSessionUseCaseProvider),
    refreshSessionUseCase: ref.read(refreshSessionUseCaseProvider),
    logoutUseCase: ref.read(logoutUseCaseProvider),
    sessionManager: ref.read(sessionManagerProvider),
    tokenManager: ref.read(tokenManagerProvider),
  );
});

// Controller
final authControllerProvider =
    StateNotifierProvider<AuthenticationController, AuthenticationState>((ref) {
  return AuthenticationController(
    loginUseCase: ref.read(loginUseCaseProvider),
    registerUseCase: ref.read(registerUseCaseProvider),
    sessionCoordinator: ref.read(sessionCoordinatorProvider),
  );
});

// Guards Providers
final guestGuardProvider = Provider<GuestGuard>((ref) => GuestGuard());
final authenticatedGuardProvider = Provider<AuthenticatedGuard>(
  (ref) => AuthenticatedGuard(),
);
final verifiedEmailGuardProvider = Provider<VerifiedEmailGuard>(
  (ref) => VerifiedEmailGuard(),
);
final profileCompletedGuardProvider = Provider<ProfileCompletedGuard>(
  (ref) => ProfileCompletedGuard(),
);
