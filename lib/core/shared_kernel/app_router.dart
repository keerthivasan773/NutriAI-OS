import 'package:go_router/go_router.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../features/auth/presentation/providers/auth_providers.dart';
import '../../features/auth/presentation/guards/auth_guards.dart';
import '../../features/auth/presentation/routes/auth_routes.dart';
import '../../features/shell/routes/shell_routes.dart';

/// Provides the centralized router configuration using go_router.
final routerProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authControllerProvider);
  
  // Initialize Guards via DI
  final guestGuard = ref.read(guestGuardProvider);
  final authGuard = ref.read(authenticatedGuardProvider);
  final verifiedGuard = ref.read(verifiedEmailGuardProvider);
  final profileGuard = ref.read(profileCompletedGuardProvider);

  return GoRouter(
    initialLocation: '/dashboard',
    redirect: (context, state) {
      // Priority 1: Check Auth
      final authRedirect = authGuard.redirect(context, state, authState);
      if (authRedirect != null && state.matchedLocation != '/login') {
         return authRedirect;
      }
      
      // If going to login/register, check guest guard
      if (state.matchedLocation == '/login') {
         return guestGuard.redirect(context, state, authState);
      }

      // Add more specific guard logic here as features expand
      return null;
    },
    routes: [
      ...authRoutes,
      ...shellRoutes,
    ],
  );
});
