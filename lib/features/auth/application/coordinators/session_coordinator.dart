import '../../../../core/shared_kernel/security/session_manager.dart';
import '../../../../core/shared_kernel/security/token_manager.dart';
import '../../domain/entities/auth_entity.dart';
import '../../domain/entities/session_entity.dart';
import '../../application/usecases/restore_session_usecase.dart';
import '../../application/usecases/refresh_session_usecase.dart';
import '../../application/usecases/logout_usecase.dart';
import '../../../../core/shared_kernel/domain/use_case.dart';

class SessionCoordinator {
  final RestoreSessionUseCase restoreSessionUseCase;
  final RefreshSessionUseCase refreshSessionUseCase;
  final LogoutUseCase logoutUseCase;
  final SessionManager sessionManager;
  final TokenManager tokenManager;

  const SessionCoordinator({
    required this.restoreSessionUseCase,
    required this.refreshSessionUseCase,
    required this.logoutUseCase,
    required this.sessionManager,
    required this.tokenManager,
  });

  Future<AuthEntity?> restoreOrRefresh() async {
    final token = await tokenManager.getToken();
    if (token == null) return null;

    final isActive = await sessionManager.isActive;
    if (isActive) {
      final result = await restoreSessionUseCase(const NoParams());
      return result.fold((l) => null, (r) => r);
    } else {
      final result = await refreshSessionUseCase(const NoParams());
      return result.fold((l) => null, (r) => r);
    }
  }

  Future<void> logout() async {
    await logoutUseCase(const NoParams());
    await tokenManager.clearToken();
    await sessionManager.endSession();
  }
}
