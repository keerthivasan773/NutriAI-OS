# NutriAI OS
## Sprint 3 – Nutrition Module
### Milestone 3 – Nutrition Logic Specification

Version: v0.3.0-dev

## Objective
Implement the complete Nutrition Logic layer using the approved Clean Architecture.

## Scope
- NutritionController
- NutritionState (Freezed)
- Riverpod providers
- UseCases
- Repository
- DTOs
- Mappers
- MockNutritionService

## State Machine
initial()
loading()
loaded()
refreshing()
empty()
error()

## Acceptance Criteria
- Mirrors Dashboard Logic architecture
- No layer violations
- UI consumes ViewModels only
