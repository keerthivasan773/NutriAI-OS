# NutriAI OS
# Sprint 2 – Platform
## Milestone 3 – Dashboard Logic Specification

Version: v0.2.0

## Objective
Integrate the Dashboard UI with a complete Clean Architecture flow using mock data only.

## Scope
- DashboardController (Riverpod)
- DashboardState (Freezed)
- DashboardRepository
- Repository implementation
- MockDashboardService
- DTOs and Mappers
- Presentation ViewModels
- Loading, Data, Empty and Error states

## Out of Scope
- Backend integration
- Firebase
- Nutrition, Workout, Health modules
- Authentication changes

## Architecture
Presentation
↓
Application
↓
Domain
↓
Data

## State Machine
initial()
  ↓
loading()
  ├── data()
  ├── empty()
  └── error()

Refresh always returns to loading() before resolving.

## Repository Flow
DashboardController
↓
GetDashboardUseCase
↓
DashboardRepository
↓
DashboardRepositoryImpl
↓
RemoteDashboardDataSource
↓
MockDashboardService

## Mock Service
Support:
- Success
- Empty
- Failure
- Configurable latency (1–2 seconds)

## Controller Responsibilities
- Execute use cases
- Emit state
- Map entities to presentation ViewModels

Must NOT:
- Access BuildContext
- Navigate
- Format UI strings

## Acceptance Criteria
- Clean Architecture preserved
- Explicit state machine
- Presentation layer remains passive
- Fully testable with mock services
