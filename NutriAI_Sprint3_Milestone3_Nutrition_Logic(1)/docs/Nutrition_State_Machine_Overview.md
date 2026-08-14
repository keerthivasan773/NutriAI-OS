# Nutrition State Machine Overview

States:
- initial
- loading
- loaded
- refreshing
- empty
- error

Rules:
- refreshing keeps previous UI visible
- loading shows NutritionSkeleton
- empty shows NutritionEmptyState
- error shows NutritionErrorState
- loaded renders Nutrition UI
