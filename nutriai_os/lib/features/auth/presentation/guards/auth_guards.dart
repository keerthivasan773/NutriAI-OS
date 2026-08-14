import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../controllers/authentication_state.dart';

abstract class RouteGuard {
  String? redirect(
    BuildContext context,
    GoRouterState state,
    AuthenticationState authState,
  );
}

class GuestGuard implements RouteGuard {
  @override
  String? redirect(
    BuildContext context,
    GoRouterState state,
    AuthenticationState authState,
  ) {
    return authState.maybeWhen(
      authenticated: (_) => '/dashboard',
      emailVerificationPending: (_) => '/verify-email',
      profileCompletionPending: (_) => '/complete-profile',
      orElse: () => null,
    );
  }
}

class AuthenticatedGuard implements RouteGuard {
  @override
  String? redirect(
    BuildContext context,
    GoRouterState state,
    AuthenticationState authState,
  ) {
    return authState.maybeWhen(
      unauthenticated: () => '/login',
      error: (_) => '/login',
      emailVerificationPending: (_) => '/verify-email',
      profileCompletionPending: (_) => '/complete-profile',
      orElse: () => null,
    );
  }
}

class VerifiedEmailGuard implements RouteGuard {
  @override
  String? redirect(
    BuildContext context,
    GoRouterState state,
    AuthenticationState authState,
  ) {
    return authState.maybeWhen(
      unauthenticated: () => '/login',
      emailVerificationPending: (_) => '/verify-email',
      orElse: () => null,
    );
  }
}

class ProfileCompletedGuard implements RouteGuard {
  @override
  String? redirect(
    BuildContext context,
    GoRouterState state,
    AuthenticationState authState,
  ) {
    return authState.maybeWhen(
      unauthenticated: () => '/login',
      profileCompletionPending: (_) => '/complete-profile',
      orElse: () => null,
    );
  }
}
