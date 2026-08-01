import 'package:go_router/go_router.dart';
import 'package:flutter/material.dart';

/// Centralized router configuration using go_router.
final GoRouter appRouter = GoRouter(
  initialLocation: '/',
  routes: [
    GoRoute(
      path: '/',
      builder: (context, state) => const Scaffold(
        body: Center(child: Text('NutriAI OS - Foundation')),
      ),
    ),
    // TODO: Add feature routes here (auth, dashboard, nutrition, etc.)
  ],
);
