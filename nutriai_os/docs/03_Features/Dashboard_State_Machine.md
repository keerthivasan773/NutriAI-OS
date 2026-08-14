# Dashboard State Machine

## States
- `Initial`: The starting state before any actions are taken.
- `Loading`: Displays `DashboardSkeleton`. Indicates an initial fetch is occurring.
- `Loaded(DashboardViewModel)`: Displays the main dashboard UI.
- `Refreshing(DashboardViewModel)`: Occurs during a pull-to-refresh. The previous `DashboardViewModel` is preserved to keep the UI visible, avoiding disruptive loading skeletons.
- `Empty`: Displays `DashboardEmptyState` when the user has absolutely no metrics or goals.
- `Error(AppException)`: Displays a failure message/retry button.

## Transition Diagram
```mermaid
stateDiagram-v2
    [*] --> Initial
    Initial --> Loading : load()
    Loading --> Loaded : UseCase success
    Loading --> Empty : UseCase success (Empty)
    Loading --> Error : UseCase failure
    
    Loaded --> Refreshing : refresh()
    Refreshing --> Loaded : UseCase success
    Refreshing --> Error : UseCase failure
    
    Error --> Loading : load()
    Empty --> Loading : load()
```
