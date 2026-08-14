# Nutrition Data Flow

NutritionScreen
    ↓
NutritionController
    ↓
UseCases
    ↓
NutritionRepository
    ↓
NutritionRepositoryImpl
    ↓
RemoteNutritionDataSource
    ↓
MockNutritionService
    ↓
DTO
    ↓
NutritionMapper
    ↓
Domain Entity
    ↓
NutritionViewModelMapper
    ↓
Presentation ViewModel

Refresh:
loaded(previous)
↓
refreshing(previous)
↓
loaded(updated)

Mock service modes:
- Success
- Empty
- Failure
