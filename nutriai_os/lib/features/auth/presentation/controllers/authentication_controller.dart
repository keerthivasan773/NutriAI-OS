import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'authentication_state.dart';
import '../../application/usecases/login_usecase.dart';
import '../../application/usecases/register_usecase.dart';
import '../../application/coordinators/session_coordinator.dart';
import '../../domain/entities/auth_entity.dart';

class AuthenticationController extends StateNotifier<AuthenticationState> {
  AuthenticationController({
    required LoginUseCase loginUseCase,
    required RegisterUseCase registerUseCase,
    required SessionCoordinator sessionCoordinator,
  })  : _loginUseCase = loginUseCase,
        _registerUseCase = registerUseCase,
        _sessionCoordinator = sessionCoordinator,
        super(const AuthenticationState.initial()) {
    _restoreSession();
  }
  final LoginUseCase _loginUseCase;
  final RegisterUseCase _registerUseCase;
  final SessionCoordinator _sessionCoordinator;

  Future<void> _restoreSession() async {
    state = const AuthenticationState.loading();
    final auth = await _sessionCoordinator.restoreOrRefresh();
    if (auth != null) {
      _emitSuccessState(auth);
    } else {
      state = const AuthenticationState.unauthenticated();
    }
  }

  void _emitSuccessState(AuthEntity auth) {
    if (auth.user?.isEmailVerified != true) {
      state =
          AuthenticationState.emailVerificationPending(auth.user?.email ?? '');
    } else if (auth.user?.isProfileCompleted != true) {
      state = AuthenticationState.profileCompletionPending(auth);
    } else {
      state = AuthenticationState.authenticated(auth);
    }
  }

  Future<void> login(String email, String password) async {
    state = const AuthenticationState.loading();
    final params = LoginParams(email: email, password: password);
    final result = await _loginUseCase(params);

    result.fold(
      (error) {
        state = AuthenticationState.error(error);
        // Reset to unauthenticated so the user can try again
        Future.delayed(const Duration(seconds: 2), () {
          if (mounted &&
              state.maybeMap(error: (_) => true, orElse: () => false)) {
            state = const AuthenticationState.unauthenticated();
          }
        });
      },
      (auth) {
        _emitSuccessState(auth);
      },
    );
  }

  Future<bool> register(String email, String password, String name) async {
    state = const AuthenticationState.loading();
    final params = RegisterParams(email: email, password: password, name: name);
    final result = await _registerUseCase(params);

    return result.fold(
      (error) {
        state = AuthenticationState.error(error);
        Future.delayed(const Duration(seconds: 2), () {
          if (mounted &&
              state.maybeMap(error: (_) => true, orElse: () => false)) {
            state = const AuthenticationState.unauthenticated();
          }
        });
        return false;
      },
      (auth) {
        state = const AuthenticationState.unauthenticated();
        return true;
      },
    );
  }

  Future<void> logout() async {
    state = const AuthenticationState.loading();
    await _sessionCoordinator.logout();
    state = const AuthenticationState.unauthenticated();
  }
}
