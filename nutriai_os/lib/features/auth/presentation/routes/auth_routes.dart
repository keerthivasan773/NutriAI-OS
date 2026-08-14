import 'package:go_router/go_router.dart';
import '../screens/splash_screen.dart';
import '../screens/welcome_screen.dart';
import '../screens/login_screen.dart';
import '../screens/register_screen.dart';
import '../screens/forgot_password_screen.dart';
import '../screens/email_verification_screen.dart';
import '../screens/complete_profile_screen.dart';
import '../../../../../core/animation/page_transition.dart';

final authRoutes = [
  GoRoute(
    path: '/',
    pageBuilder: (context, state) =>
        buildPageTransition(child: const SplashScreen()),
  ),
  GoRoute(
    path: '/welcome',
    pageBuilder: (context, state) =>
        buildPageTransition(child: const WelcomeScreen()),
  ),
  GoRoute(
    path: '/login',
    pageBuilder: (context, state) =>
        buildPageTransition(child: const LoginScreen()),
  ),
  GoRoute(
    path: '/register',
    pageBuilder: (context, state) =>
        buildPageTransition(child: const RegisterScreen()),
  ),
  GoRoute(
    path: '/forgot-password',
    pageBuilder: (context, state) =>
        buildPageTransition(child: const ForgotPasswordScreen()),
  ),
  GoRoute(
    path: '/verify-email',
    pageBuilder: (context, state) =>
        buildPageTransition(child: const EmailVerificationScreen()),
  ),
  GoRoute(
    path: '/complete-profile',
    pageBuilder: (context, state) =>
        buildPageTransition(child: const CompleteProfileScreen()),
  ),
];
