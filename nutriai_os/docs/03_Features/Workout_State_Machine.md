# Workout State Machine

## Overview
The Workout Module strictly adheres to the Freezed State Machine lifecycle established in the Dashboard and Nutrition modules. This prevents UI inconsistency and removes the need for fragmented boolean flags (e.g., `isLoading`, `hasError`).

## Core State Lifecycle
The `WorkoutController` natively handles the following UI-bound states:
- `WorkoutState.initial()`: Controller booted, UseCases unresolved.
- `WorkoutState.loading()`: Initial fetch in progress. Triggers `WorkoutSkeleton`.
- `WorkoutState.loaded(WorkoutSessionViewModel)`: Success. Renders primary UI components.
- `WorkoutState.refreshing(WorkoutSessionViewModel)`: User triggered pull-to-refresh. Previous UI remains visible beneath the `RefreshIndicator`.
- `WorkoutState.empty()`: Fetched successfully, but no workouts are logged.
- `WorkoutState.error(AppException)`: Network or domain failure. Triggers `WorkoutErrorState`.

## Future Workout Lifecycle Roadmap (Planned States)
As the application advances towards real-time tracking, the following states are reserved for future implementation. **Do not implement these in M3.**
- `WorkoutState.workoutInProgress()`: Active stopwatch, live set tracking.
- `WorkoutState.workoutPaused()`: Rest timer active.
- `WorkoutState.workoutCompleted()`: Temporary state before navigating to the summary view.

## Refresh Integrity
A critical requirement of the state machine is that `Refreshing` must never trigger `WorkoutSkeleton`. When `refresh()` is called from a `Loaded` state, the previous `WorkoutSessionViewModel` is passed into the `Refreshing` state. This guarantees the user continues seeing their data while the network request resolves in the background.

## Error Recovery
If a pull-to-refresh fails (`Refreshing` -> `Error`), the UI gracefully transitions to `Error(AppException)`. A user-facing "Retry" button on the error screen will execute `load()`, resetting the cycle back to `Loading`.

## Future Integration
All future features (Workout Timers, Rest Timers, Supersets, AI Coaching) must be integrated directly into the `WorkoutController`. Bypassing the established architecture to inject ephemeral states is strictly forbidden.
