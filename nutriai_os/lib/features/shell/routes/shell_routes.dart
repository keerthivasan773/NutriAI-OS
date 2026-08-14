import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../presentation/screens/app_shell.dart';
import '../../dashboard/presentation/screens/dashboard_screen.dart';
import '../../nutrition/presentation/screens/nutrition_screen.dart';
import '../../workout/presentation/screens/workout_screen.dart';
import '../../health/presentation/screens/health_screen.dart';
import '../../profile/presentation/screens/profile_screen.dart';

final shellRoutes = [
  StatefulShellRoute.indexedStack(
    builder: (context, state, navigationShell) {
      return AppShell(navigationShell: navigationShell);
    },
    branches: [
      StatefulShellBranch(
        routes: [
          GoRoute(
            path: '/dashboard',
            builder: (context, state) => const DashboardScreen(),
          ),
        ],
      ),
      StatefulShellBranch(
        routes: [
          GoRoute(
            path: '/nutrition',
            builder: (context, state) => const NutritionScreen(),
          ),
        ],
      ),
      StatefulShellBranch(
        routes: [
          GoRoute(
            path: '/workout',
            builder: (context, state) => const WorkoutScreen(),
            routes: [
              GoRoute(
                path: 'details',
                builder: (context, state) =>
                    const Scaffold(body: Text('Workout Details')),
              ),
            ],
          ),
        ],
      ),
      StatefulShellBranch(
        routes: [
          GoRoute(
            path: '/health',
            builder: (context, state) => const HealthScreen(),
          ),
        ],
      ),
      StatefulShellBranch(
        routes: [
          GoRoute(
            path: '/profile',
            builder: (context, state) => const ProfileScreen(),
          ),
        ],
      ),
    ],
  ),
];
