# Nutrition UI

## Overview
The Presentation Layer of the Nutrition module provides a responsive, premium interface for tracking daily macros, meals, and water.

## Component Hierarchy
- `NutritionScreen`
  - `DailyNutritionSummary` (Hero)
  - `MacroProgressCard` (Calories, Protein, Carbs, Fat, Fiber)
  - `MealTimeline`
    - `MealSection` (Breakfast, Lunch, Dinner, Snacks)
      - `MealCard`
        - `FoodListItem`
  - `WaterTracker`
    - `WaterProgress`
    - `WaterGlassButton`
    - `WaterHistory`
  - `MicronutrientSummary`
    - `NutrientCard` (Sugar, Sodium, Iron, etc.)
  - `NutritionQuickActions`

## Layout & Responsive Strategy
- **Phone**: `CustomScrollView` with vertical slivers.
- **Tablet**: Adaptive two-column layout using `AppBreakpoints.tablet`. Left column pins macros/summary, right column handles scrollable timeline.

## Dummy Data Strategy
Until Milestone 3 introduces Riverpod, all views are fed statically via `NutritionDummyData` utilizing presentation-only `ViewModels`.

## Accessibility
WCAG 2.2 AA compliant. `Semantics` tags wrap complex progress visuals to read coherently. Minimum 48dp targets maintained on actionable components.

## Future Integration
In Milestone 3, `nutrition_screen.dart` will convert to a `ConsumerWidget` wired to `NutritionController`.
