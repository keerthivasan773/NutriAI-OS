import 'package:flutter_riverpod/flutter_riverpod.dart';

enum AuthPreviewState { idle, loading, success, error }

class AuthUiPreviewNotifier extends StateNotifier<AuthPreviewState> {
  AuthUiPreviewNotifier() : super(AuthPreviewState.idle);

  Future<void> simulateAction({required bool success}) async {
    state = AuthPreviewState.loading;
    await Future.delayed(const Duration(seconds: 2));
    state = success ? AuthPreviewState.success : AuthPreviewState.error;
    
    // Reset back to idle after a moment if error
    if (!success) {
      await Future.delayed(const Duration(seconds: 2));
      if (mounted) state = AuthPreviewState.idle;
    }
  }
  
  void reset() => state = AuthPreviewState.idle;
}

final authUiPreviewProvider = StateNotifierProvider<AuthUiPreviewNotifier, AuthPreviewState>((ref) {
  return AuthUiPreviewNotifier();
});
