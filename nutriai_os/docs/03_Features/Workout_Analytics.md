# Workout Analytics

## Overview
The Workout Analytics module establishes the Presentation Layer for visualizing user training data (Volume, PR progression, Muscle Distribution). It focuses solely on UI rendering, utilizing presentation-specific ViewModels and dummy data, deferring business logic and real data binding to future milestones.

## Shared Chart Wrapper Strategy
To eliminate duplicate boilerplate and strictly contain third-party dependencies, all `fl_chart` wrappers (`LineChartWidget`, `BarChartWidget`, `DonutChartWidget`, `ChartLegend`) reside centrally at `lib/core/presentation/charts/`. 

These core wrappers are entirely feature-agnostic. They expose primitive configuration APIs (e.g., standard generic objects for mapping data points) and have absolutely zero knowledge of Workout or Nutrition ViewModels. The rest of the application must never reference `fl_chart` directly.

## Feature-Specific Composition
All workout-specific analytics components reside in `features/workout/presentation/components/analytics/`. 
Components such as `VolumeTrendCard` and `MuscleDistributionCard` consume `WorkoutTrendViewModel` and `MuscleDistributionViewModel` respectively. The cards internally parse these Domain-agnostic view models into the primitive configuration arrays required by the shared core charts, executing a clean handoff between feature-specific data and shared visual primitives.

## Component Hierarchy
- `WorkoutAnalyticsScreen` (Root CustomScrollView)
  - `AnalyticsOverview` (High-level rolling metrics)
  - `AnalyticsSection` (Volume Trend)
    - `VolumeTrendCard` ➔ Composes Core `LineChartWidget`
  - `AnalyticsSection` (Muscle Focus)
    - `MuscleDistributionCard` ➔ Composes Core `DonutChartWidget`
  - `AnalyticsSection` (Progression)
    - `PRProgressCard` ➔ Composes Core `BarChartWidget`
  - `AnalyticsSection` (Consistency & Streaks)
    - `StreakCard`
    - `ConsistencyCard`
  - `AnalyticsSection` (Recovery Status)
    - `RecoveryCard`
  - `AnalyticsSection` (Goals)
    - `GoalCompletionCard`
  - `AnalyticsSection` (AI-style Insights)
    - `InsightCard` (x3)

## Responsive Strategy
- **Phone**: Linear vertical `SliverList`.
- **Tablet**: Adaptive dual-column layout.
- **Desktop**: Centered inside a `ConstrainedBox` locked to `AppBreakpoints.desktop`.

## Accessibility
- **WCAG 2.2 AA**: Adhere to Material 3 dark/light modes.
- **Chart Semantics**: The `fl_chart` canvases will be wrapped in a `Semantics` node requiring a summary label (e.g., "Volume Trend: Upward trajectory").
- **Dynamic Text Scaling**: Support 200% scaling via `Wrap` or `Expanded` flex layouts.

## Mock Data Strategy
Data is decentralized via `AnalyticsDummyData`, returning statically declared ViewModels to permit UI iteration before M5.

## Future Logic Integration
In Milestone 5, `AnalyticsDummyData` will be replaced by `ref.watch(workoutAnalyticsControllerProvider).when(...)`, hooking the static visual layout directly into the Clean Architecture repository stack.
