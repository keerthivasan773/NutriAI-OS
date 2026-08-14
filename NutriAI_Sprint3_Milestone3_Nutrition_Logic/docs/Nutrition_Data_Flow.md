# Nutrition Data Flow

MockNutritionService
        ↓
Nutrition DTOs
        ↓
NutritionMapper
        ↓
Domain Entities
        ↓
NutritionViewModelMapper
        ↓
Presentation ViewModels
        ↓
Nutrition UI

## Repository Contract
- fetchDailyNutrition()
- fetchMeals()
- fetchWater()
- logMeal()
- logWater()

## Error Flow
DataSource -> Repository -> UseCase -> Controller -> NutritionState.error()

## Refresh Flow
Loaded -> Refreshing(previousData) -> Loaded(updatedData)
