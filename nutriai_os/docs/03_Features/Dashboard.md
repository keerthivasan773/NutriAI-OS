# Dashboard Feature

## Overview
The Dashboard serves as the primary landing interface for NutriAI OS following authentication. It provides an at-a-glance summary of daily progress, actionable goals, core metrics, and quick tracking actions.

## Architecture & Layout
- **Presentation Layer Only (Sprint 2 M2)**: The UI is currently built as a standalone presentation layer driven by mock `ViewModels`.
- **Responsive Strategy**: 
  - Uses `CustomScrollView` (Slivers) for optimal 60fps performance.
  - Switches to a two-column layout on tablets (triggered by `AppBreakpoints.tablet`), ensuring large screens utilize real estate effectively.
- **Components**: The UI is composed of highly reusable, granular widgets (e.g., `MetricCard`, `GoalCard`, `GreetingHeader`) rather than monolithic blocks.

## Dummy Data Strategy
Data currently flows from `DashboardDummyData` statically injecting properties into view-specific models (`GreetingViewModel`, `MetricViewModel`, etc.). This isolates the presentation boundary.

## Accessibility
- **WCAG 2.2 AA**: Contrast guidelines and touch targets (>= 48dp) are strictly maintained.
- **Semantics**: Complex visual widgets merge their individual data points into singular semantic labels for cohesive screen-reader flow.

## Future Integration (Milestone 3)
In the next milestone, this static UI will be hydrated via a `DashboardController` (Riverpod) communicating with domain UseCases to stream live user statistics and goals. The `DashboardSkeleton` will trigger during loading states.
