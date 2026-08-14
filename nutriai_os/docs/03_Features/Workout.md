# Workout Module

## Overview
The Workout module is built upon the same Feature-First Clean Architecture as the Dashboard and Nutrition modules. It securely tracks workout routines, historical sessions, individual exercises, and personal records without coupling Domain entities directly to the UI.

## Entity Hierarchy
The Domain layer rigidly models the realities of fitness tracking:
- `WorkoutEntity`: A planned template or routine (e.g., "Push Day").
- `WorkoutSessionEntity`: A specific, historical execution of a routine bounded by a start/end time.
  - Contains multiple `ExerciseEntity` objects.
    - Each `ExerciseEntity` contains multiple `ExerciseSetEntity` objects (tracking reps, weight, RPE).
- `PersonalRecordEntity`: A decoupled representation of an all-time best (e.g., "Deadlift 180kg x1"), isolated from sessions to power future AI and Analytics modules easily.
- `WorkoutGoalEntity`: Weekly or monthly training targets.
- `WorkoutSummaryEntity`: High-level metrics (total volume, sets, duration).

## Repository Contract
The `WorkoutRepository` acts as the single source of truth for the Application Layer. All methods return `Either<AppException, T>` to guarantee safe failure handling.
- `fetchDailyWorkout(DateTime)`
- `fetchWorkoutHistory(DateTimeRange)`
- `fetchWorkoutSession(String sessionId)`
- `fetchWorkoutGoals()`
- `logWorkout(WorkoutSessionEntity)`
- `completeWorkout(String sessionId)`

## Session Lifecycle
1. **Selection**: User selects a `WorkoutEntity` template.
2. **Execution**: A new `WorkoutSessionEntity` is instantiated in memory.
3. **Logging**: User appends `ExerciseSetEntity` data to specific exercises.
4. **Completion**: Session is finalized, timestamped, and written to the repository. The system checks against `PersonalRecordEntity` definitions to potentially award new PRs.

## Planned Milestones
- **M1 (Foundation)**: Architectural scaffolding (Entities, DTOs, Contracts).
- **M2 (UI)**: Presentation Layer mapping and responsive component generation.
- **M3 (Logic)**: Riverpod integration mapping the UI to the Domain using a `MockWorkoutService`.
- **M4 (Analytics)**: Weekly volume graphs and PR timelines.

## Future Analytics Integration
By explicitly separating `PersonalRecordEntity` and adding `muscleGroup`, `equipment`, and `movementPattern` to `ExerciseEntity`, future analytics and AI models can easily query historical volume per muscle group without writing complex data-aggregation parsers.
