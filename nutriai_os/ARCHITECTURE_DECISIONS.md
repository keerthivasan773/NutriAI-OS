# Architecture Decision Records (ADRs)

## ADR-001: Flutter + Riverpod
**Context**: We need a cross-platform framework and state management solution.
**Decision**: Use Flutter for native compilation. Use Riverpod for compile-safe dependency injection and state management.
**Status**: Accepted

## ADR-002: Clean Architecture
**Context**: Long-term enterprise scalability requires decoupling logic from UI.
**Decision**: Adopt Uncle Bob's Clean Architecture strictly separating Domain, Data, and Presentation.
**Status**: Accepted

## ADR-003: Feature-first modules
**Context**: Grouping by layer (e.g. all domains together) scales poorly.
**Decision**: Group files by feature first (`features/auth/domain/...`), then by layer.
**Status**: Accepted

## ADR-004: Drift SQLite
**Context**: The app requires robust relational local data with compile-time query safety.
**Decision**: Use Drift as the SQLite ORM instead of Hive/sqflite.
**Status**: Accepted

## ADR-005: Offline-first
**Context**: Health tracking must work without internet.
**Decision**: All data is written locally first via Repositories, then synced via SyncManager when connectivity is restored.
**Status**: Accepted

## ADR-006: Design System
**Context**: Preventing UI fragmentation across developers.
**Decision**: Enforce a strict, token-based Design System (`tokens/`, `themes/`, `widgets/`). No hardcoded colors or spacing allowed.
**Status**: Accepted

## ADR-007: AI Provider Abstraction
**Context**: AI LLMs swap out frequently. We cannot tie the app to one provider.
**Decision**: Use an `AiOrchestrator` to abstract underlying LLM providers from the feature UI.
**Status**: Accepted

## ADR-008: go_router
**Context**: Deep linking and complex navigation state is hard to maintain.
**Decision**: Use `go_router` for declarative routing and deep linking support.
**Status**: Accepted
