# Nutrition Analytics

## Overview
The Nutrition Analytics module provides actionable insights into dietary and hydration habits, completely decoupled from business logic via Presentation-only ViewModels.

## Component Hierarchy
- `NutritionAnalyticsScreen`
  - `AnalyticsOverview`
  - `AnalyticsSection`
    - `AnalyticsCard`
      - `LineChartWidget` / `DonutChartWidget` / `BarChartWidget`
      - `ChartLegend`
  - `InsightCard` (Driven by `NutritionInsightViewModel`)

## Chart Strategy
Charts are powered by `fl_chart`. However, all `fl_chart` dependencies and specific data structures are strictly encapsulated inside `LineChartWidget`, `DonutChartWidget`, and `BarChartWidget`. These wrapper widgets expose generic, simple APIs for consumption by any feature across NutriAI OS.

## Responsive Strategy
- **Phone**: Vertical `SliverList`.
- **Tablet / Landscape**: Adaptive two-column dashboard ensuring charts do not stretch out of proportion.

## Dummy Data Strategy
Until Milestone 5, the UI is fed statically by `AnalyticsDummyData`.

## Future Integration (Milestone 5)
In Sprint 3 M5, Riverpod controllers will hydrate these generic views by mapping historical domain metrics (like `DailyNutritionEntity` arrays) into the specialized ViewModels designed here.
