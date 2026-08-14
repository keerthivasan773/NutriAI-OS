# Dashboard Data Model Specification

## Domain Entities
- DashboardEntity
- MetricEntity
- GoalEntity
- WeeklySummaryEntity

## DTOs
- DashboardDto
- MetricDto
- GoalDto
- WeeklySummaryDto

## Presentation ViewModels
- GreetingViewModel
- MetricViewModel
- GoalViewModel
- QuickActionViewModel
- WeeklySummaryViewModel

## Mapping Strategy
DTO
↓
Entity
↓
Presentation ViewModel

Presentation ViewModels must never be used outside the Presentation layer.

## Notes
Avoid leaking DTOs or Entities into widgets.
All mapping should occur before data reaches the UI.
