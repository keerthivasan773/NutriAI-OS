# Navigation Architecture

## Overview
NutriAI OS utilizes `go_router` with `StatefulShellRoute.indexedStack` to power the core application navigation. This ensures independent, persistent navigation stacks for each major feature tab while supporting robust deep-linking.

## Shell Structure
- **AppShell (`app_shell.dart`)**: The root scaffold hosting the `NavigationBar` (bottom) and `AdaptiveAppBar` (top). It consumes a `StatefulNavigationShell` from `go_router`.
- **Branches**: The shell is divided into 5 independent branches:
  1. Dashboard
  2. Nutrition
  3. Workout
  4. Health
  5. Profile

## Route Composition
Routing is decentralized.
- `shell_routes.dart` defines the `StatefulShellRoute` and all branch sub-routes.
- `app_router.dart` simply imports and composes `shellRoutes` along with `authRoutes`, injecting the global `AuthGuards` across all routes.
