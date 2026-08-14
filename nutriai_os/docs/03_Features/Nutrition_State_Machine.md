# Nutrition State Machine

## Overview
The `NutritionController` manages UI states strictly through a `Freezed` union, mirroring the Dashboard pattern.

## State Lifecycle
1. **Initial**: `NutritionState.initial()`
2. **Loading**: `NutritionState.loading()` -> Triggers `NutritionSkeleton`.
3. **Loaded**: `NutritionState.loaded(DailyNutritionViewModel)` -> Mounts data Slivers.
4. **Refreshing**: `NutritionState.refreshing(DailyNutritionViewModel)` -> Fires background fetch. Existing data remains visible. `RefreshIndicator` animates. `NutritionSkeleton` is explicitly bypassed.
5. **Empty**: `NutritionState.empty()` -> Mounts `NutritionEmptyState` when 0 meals/water logged.
6. **Error**: `NutritionState.error(AppException)` -> Mounts `NutritionErrorState`.

## Refresh Behaviour
The Refresh lifecycle is tightly optimized. When `refresh()` is called from a `Loaded` state, the previous data payload is preserved inside the `Refreshing` state. The UI binds to this payload, avoiding flash-of-skeleton thrashing, resulting in a smooth UX.

## Error Transitions
Failures are mapped to `AppException` via `fpdart`. If loading fails from initial, it transitions to `Error`. If refreshing fails, it can either transition to `Error` (wiping the screen) or emit a temporary snackbar while falling back to `Loaded(previousData)`, based on UX preference.

## Future Integration (Milestone 4)
In Sprint 4, the state machine will remain completely untouched. The underlying `MockNutritionService` will be swapped for the production database, and the state lifecycle will flawlessly handle the real network latencies.
