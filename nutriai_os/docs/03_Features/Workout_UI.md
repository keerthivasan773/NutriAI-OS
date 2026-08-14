# Workout UI

## Overview
The Workout UI establishes the Presentation Layer components for logging, tracking, and reviewing fitness data. This milestone relies entirely on Presentation ViewModels and isolated static dummy data, avoiding any state orchestration or business logic.

## Component Hierarchy
The UI rigidly separates responsibilities to avoid monolithic rendering:
- `WorkoutScreen`
  - `WorkoutHeader` (Greeting, date, status, muscle group focus)
  - `WorkoutOverview` (Statistics, overall volume)
  - `WorkoutQuickActions` (Start, Resume, Log PR, History. Placeholders for AI/Templates)
  - `ActiveWorkoutCard` (Focuses exclusively on current or upcoming routine)
    - `ExerciseSection`
      - `ExerciseCard` (Exercise info, equipment, collapse state)
        - `ExerciseSetRow` (Set number, weight, reps, RPE, completion checkbox)
  - `WorkoutProgressCard` (Weekly goals)
  - `PersonalRecordCard` (Exercise name, value, date, trend indicator)
  - `WorkoutSummaryCard` (Historical metrics)

## Responsive Strategy
- **Phone**: A continuous vertical `SliverList`.
- **Tablet / Desktop**: A dual-column layout leveraging `AppBreakpoints` to prevent horizontal stretching. `WorkoutHeader` and `ActiveWorkoutCard` occupy the primary column; `WorkoutProgressCard`, `PersonalRecordCard`, and `WorkoutSummaryCard` stack on the secondary column.

## Dummy Data Strategy
To prevent a monolithic dummy payload, mock data is decentralized into dedicated static providers:
- `active_workout_dummy_data.dart`
- `workout_summary_dummy_data.dart`
- `personal_record_dummy_data.dart`

This allows individual components to be hydrated cleanly in M2, streamlining their transition to Riverpod controllers in M3.

## Accessibility
- **WCAG 2.2 AA**: Verified contrast on success/failure states.
- **Semantics**: `ExerciseSetRow` fuses its granular data (reps, weight) into a single, cohesive semantic label to prevent screen readers from stuttering over disjointed text fields.
- **Touch Targets**: Minimum 48dp on all action buttons and `ExerciseSetRow` checkboxes.

## Motion
- Utilizes implicit animations (`AnimatedContainer`, `AnimatedCrossFade`) for expanding/collapsing `ExerciseCard`.
- Entrance animations for `PersonalRecordCard` loading.

## Future Logic Integration (Milestone 3)
The UI components are entirely ignorant of Domain entities. In Sprint 4 M3, Riverpod controllers will map `WorkoutSessionEntity` to `WorkoutSessionViewModel`, replacing the dummy data files with real `ref.watch` reactive streams.
