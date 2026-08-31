import 'package:go_router/go_router.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../features/auth/presentation/providers/auth_providers.dart';
import '../../features/auth/presentation/routes/auth_routes.dart';
import '../../features/shell/routes/shell_routes.dart';

/// Provides the centralized router configuration using go_router.
final routerProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authControllerProvider);

  // Initialize Guards via DI
  final guestGuard = ref.read(guestGuardProvider);
  final authGuard = ref.read(authenticatedGuardProvider);
  // final verifiedGuard = ref.read(verifiedEmailGuardProvider);
  // final profileGuard = ref.read(profileCompletedGuardProvider);

  return GoRouter(
    initialLocation: '/dashboard',
    redirect: (context, state) {
      final isGuestRoute = state.matchedLocation == '/login' ||
          state.matchedLocation == '/register' ||
          state.matchedLocation == '/welcome' ||
          state.matchedLocation == '/forgot-password';

      // If accessing a guest route, check guestGuard (redirects authenticated users to /dashboard)
      if (isGuestRoute) {
        return guestGuard.redirect(context, state, authState);
      }

      // Priority 1: Check Auth for protected routes
      final authRedirect = authGuard.redirect(context, state, authState);
      if (authRedirect != null) {
        return authRedirect;
      }

      return null;
    },
    routes: [...authRoutes, ...shellRoutes],
  );
});
