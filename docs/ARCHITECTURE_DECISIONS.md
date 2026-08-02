# NutriAI OS - Architecture Decision Records (ADR)

This document is the official source of truth for all architectural decisions made in the NutriAI OS platform. It serves as an enterprise software architecture handbook, ensuring that all engineering decisions are formally recorded, easily understood, and historically traceable.

## Table of Contents

1. [Product Foundation](#section-1--product-foundation)
2. [Software Architecture](#section-2--software-architecture)
3. [State Management](#section-3--state-management)
4. [Navigation](#section-4--navigation)
5. [Database](#section-5--database)
6. [Networking](#section-6--networking)
7. [Security](#section-7--security)
8. [AI](#section-8--ai)
9. [UI System](#section-9--ui-system)
10. [Performance](#section-10--performance)
11. [Quality](#section-11--quality)
12. [Future](#section-12--future)
13. [Decision Matrix](#decision-matrix)
14. [Architecture Principles](#architecture-principles)
15. [Architecture Review Checklist](#architecture-review-checklist)
16. [Future ADR Log](#future-adr-log)

---

# SECTION 1 — PRODUCT FOUNDATION

## ADR-001
**Title**: Flutter as the primary application framework.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: We need to deliver a high-performance, visually rich application across multiple platforms without duplicating engineering effort across iOS and Android teams.
**Decision**: Adopt Flutter as the sole framework for all mobile client development.
**Rationale**: Flutter provides a high-performance rendering engine (Impeller/Skia) that guarantees 60+ FPS, alongside a unified codebase. This drastically reduces time-to-market while ensuring absolute UI consistency across platforms.
**Alternatives Considered**: React Native (rejected due to JS bridge overhead and UI inconsistencies), Native Swift/Kotlin (rejected due to doubling the required engineering resources).
**Consequences**: The engineering team must maintain deep expertise in Dart. We are reliant on the Flutter ecosystem for third-party SDKs (e.g., specific hardware integrations).
**Future Considerations**: Support for Flutter Web and Desktop if the product expands beyond mobile.
**Related Documents**: ADR-002

## ADR-002
**Title**: Cross-platform mobile-first strategy.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: NutriAI targets users tracking health metrics on the go, primarily interacting via smartphones.
**Decision**: Prioritize mobile form factors (iOS/Android) as first-class citizens in all UI/UX and architectural decisions.
**Rationale**: 95%+ of health and nutrition tracking occurs on mobile devices. Designing for mobile first ensures that the most constrained environments (screen size, battery, network) dictate the performance baseline.
**Alternatives Considered**: Web-first (rejected due to poor native hardware access for camera/health sensors).
**Consequences**: UI components must strictly adhere to mobile touch targets (48x48dp minimum).
**Future Considerations**: Tablet optimizations will be treated as an adaptive extension of the mobile layouts.
**Related Documents**: ADR-045

## ADR-003
**Title**: Offline-first philosophy.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: Health tracking must not fail if the user enters a dead zone (e.g., at the gym or traveling).
**Decision**: Implement an offline-first architecture where all data mutations are written to a local database first and synced asynchronously.
**Rationale**: Users expect immediate feedback. Blocking UI interactions on network requests leads to perceived sluggishness and data loss in poor connectivity areas.
**Alternatives Considered**: Cloud-first with local caching (rejected because mutations fail without internet).
**Consequences**: Requires complex background synchronization logic and conflict resolution mechanisms.
**Future Considerations**: Implementing CRDTs (Conflict-free Replicated Data Types) for seamless multi-device sync.
**Related Documents**: ADR-019, ADR-060

## ADR-004
**Title**: Privacy-first architecture.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: NutriAI OS handles highly sensitive Personal Health Information (PHI).
**Decision**: All sensitive data must be encrypted at rest, and cloud backups must be strictly opt-in.
**Rationale**: Mishandling health data destroys user trust and risks regulatory fines (HIPAA/GDPR). Privacy must be baked into the data layer, not bolted on.
**Alternatives Considered**: Standard cloud syncing (rejected due to privacy risks).
**Consequences**: Device loss means data loss if the user declines cloud backups. Search and AI features must primarily execute or be anonymized locally.
**Future Considerations**: Local AI models to process data without it ever leaving the device.
**Related Documents**: ADR-030, ADR-038

## ADR-005
**Title**: Accessibility-first development.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: Health applications serve diverse demographics, including users with visual or motor impairments.
**Decision**: Mandate semantic labels, scalable fonts, and strict contrast ratios (WCAG AA) from Day 1.
**Rationale**: Retrofitting accessibility into a mature app is exponentially more expensive than designing it correctly upfront.
**Alternatives Considered**: Adding accessibility later (rejected).
**Consequences**: Slower initial UI development speed as developers must define semantic boundaries and test with screen readers.
**Future Considerations**: Achieving WCAG AAA compliance.
**Related Documents**: ADR-040

---

# SECTION 2 — SOFTWARE ARCHITECTURE

## ADR-006
**Title**: Feature-first folder structure.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: As the app grows, navigating a codebase grouped by technical layers (`lib/models`, `lib/controllers`) becomes impossible.
**Decision**: Structure the codebase by feature (`lib/features/auth`, `lib/features/nutrition`), grouping all layers of a feature together.
**Rationale**: Developers work on features, not isolated layers. Feature-first grouping increases cohesion, isolates boundaries, and makes code deletion or extraction trivial.
**Alternatives Considered**: Layer-first (rejected due to poor scaling), Domain-Driven Design (pure) (rejected as too verbose for Flutter without feature mapping).
**Consequences**: Shared code must be carefully managed in a `shared_kernel` to prevent feature entanglement.
**Future Considerations**: Micro-frontends or separate packages for massive features.
**Related Documents**: ADR-007

## ADR-007
**Title**: Clean Architecture.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: Mixing UI, business logic, and API calls leads to unmaintainable spaghetti code.
**Decision**: Strictly adopt Uncle Bob's Clean Architecture within each feature module.
**Rationale**: Clean Architecture inverts dependencies so that the core domain logic has zero knowledge of the UI, database, or network. This guarantees testability and long-term maintainability.
**Alternatives Considered**: MVC / MVVM without strict layer enforcement (rejected due to long-term technical debt).
**Consequences**: High boilerplate overhead. Requires discipline to map Data Transfer Objects (DTOs) to Domain Entities.
**Future Considerations**: Automating boilerplate generation for standard CRUD features.
**Related Documents**: ADR-008

## ADR-008
**Title**: Layer separation: Presentation, Application, Domain, Data.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: We need explicit boundaries within Clean Architecture.
**Decision**: Divide each feature into: Domain (Entities/Interfaces), Data (Repositories/DataSources), and Presentation (UI/State). (Application layer merged into Presentation/Domain for simplicity in Flutter).
**Rationale**: This explicit separation ensures that the UI only depends on the Domain, and the Data layer implements the Domain interfaces.
**Alternatives Considered**: Merging Data and Domain (rejected, breaks dependency inversion).
**Consequences**: Models must be translated between Data (DTOs) and Domain (Entities).
**Future Considerations**: Implementing explicit Application layers (UseCases) if business logic becomes too complex for Riverpod Notifiers.
**Related Documents**: ADR-007

## ADR-009
**Title**: Repository Pattern.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: The application fetches data from local databases, network APIs, and caches.
**Decision**: Use the Repository Pattern to abstract the origin of data from the rest of the application.
**Rationale**: Repositories act as a single source of truth, orchestrating the local cache and remote API. The UI should never know if data came from SQLite or a REST endpoint.
**Alternatives Considered**: Direct API/DB calls from UI controllers (rejected due to untestability and duplication).
**Consequences**: Every data entity requires a formal Repository interface and implementation.
**Future Considerations**: Generic caching repositories to reduce boilerplate.
**Related Documents**: ADR-022

## ADR-010
**Title**: Dependency Injection using Riverpod.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: Objects require dependencies (e.g., Repositories need API clients). Manual injection is error-prone.
**Decision**: Use Riverpod strictly as a compile-safe Dependency Injection (DI) framework, in addition to state management.
**Rationale**: Riverpod guarantees that dependencies are resolved at compile-time, eliminating runtime `ProviderNotFound` exceptions common with `provider` or `get_it` locators.
**Alternatives Considered**: `get_it` + `injectable` (rejected due to reliance on code generation for standard DI).
**Consequences**: All classes must be instantiated via `Provider` definitions.
**Future Considerations**: Scoped providers for memory optimization.
**Related Documents**: ADR-013

## ADR-011
**Title**: Interface-first development.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: Hardcoding concrete implementations makes mocking and future replacements impossible.
**Decision**: All external services (Network, Database, Analytics, Security) MUST be defined by an `abstract class` interface.
**Rationale**: Interfaces allow us to swap out Firebase for Mixpanel, or SQLite for Hive, without altering a single line of business logic.
**Alternatives Considered**: Concrete service classes (rejected due to tight coupling).
**Consequences**: Slight increase in file count and boilerplate.
**Future Considerations**: Enforcing interface adherence via custom lint rules.
**Related Documents**: ADR-012

## ADR-012
**Title**: Composition over inheritance.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: Deep inheritance trees in Flutter UI and domain models lead to fragile base class problems.
**Decision**: Prefer composing small, reusable classes and widgets over extending massive base classes.
**Rationale**: Composition is inherently more flexible. A widget composed of a standard `AppCard` and `AppText` is easier to maintain than a monolithic `BaseUserProfileWidget` inheritance tree.
**Alternatives Considered**: Standard OOP inheritance hierarchies (rejected).
**Consequences**: Requires breaking down UI into many small files.
**Future Considerations**: N/A.
**Related Documents**: ADR-043

---

# SECTION 3 — STATE MANAGEMENT

## ADR-013
**Title**: Riverpod as the official state management solution.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: Managing complex asynchronous state in Flutter is difficult natively.
**Decision**: Adopt `flutter_riverpod` exclusively for all application and UI state management.
**Rationale**: Riverpod offers compile-safe, globally accessible, and highly testable state containers. It natively handles asynchronous data states (loading, error, data).
**Alternatives Considered**: BLoC (rejected due to excessive boilerplate), Provider (rejected due to runtime exceptions).
**Consequences**: The team must master `Notifier`, `AsyncNotifier`, and `ref.watch`/`ref.listen` paradigms.
**Future Considerations**: Adopting Riverpod Generator entirely if syntax becomes too verbose.
**Related Documents**: ADR-014

## ADR-014
**Title**: Async state handling strategy.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: The app performs many network and database operations that take time.
**Decision**: All asynchronous operations must be modeled using Riverpod's `AsyncValue` to explicitly handle Loading, Data, and Error states in the UI.
**Rationale**: It forces developers to handle edge cases (loading indicators and error screens) at compile time, preventing silent UI failures.
**Alternatives Considered**: Custom state enums (rejected as reinventing the wheel).
**Consequences**: UI code will consistently feature `.when(data: ..., loading: ..., error: ...)` patterns.
**Future Considerations**: Standardizing a global error handler for `AsyncError` states.
**Related Documents**: ADR-013

## ADR-015
**Title**: Immutable state.
**Status**: Accepted
**Date**: 2026-08-01
**Context**: Mutating state objects directly leads to race conditions and UI rendering bugs in declarative frameworks.
**Decision**: All state objects must be strictly immutable, leveraging the `equatable` or `freezed` packages.
**Rationale**: Immutability guarantees that state changes are predictable and forces the creation of new instances, which correctly triggers UI rebuilds in Flutter.
**Alternatives Considered**: Mutable state classes (rejected due to unpredictable UI updates).
**Consequences**: Requires `copyWith` methods and higher memory allocation for state transitions.
**Future Considerations**: Broad adoption of `freezed` for union types in state.
**Related Documents**: N/A

---

# SECTION 4 — NAVIGATION

## ADR-016
**Title**: go_router
**Status**: Accepted
**Date**: 2026-08-01
**Context**: Standard Flutter `Navigator 1.0` lacks robust deep linking and URL mapping.
**Decision**: Use `go_router` as the exclusive navigation package.
**Rationale**: `go_router` provides declarative routing, fully supports Flutter Web URLs, natively handles deep linking, and is officially maintained by the Flutter team.
**Alternatives Considered**: AutoRoute (rejected due to heavy reliance on code generation), standard Navigator 2.0 (rejected due to extreme verbosity).
**Consequences**: Navigation relies on string paths or route names rather than direct widget pushes.
**Future Considerations**: Implementing strongly-typed routing with `go_router_builder`.
**Related Documents**: ADR-017, ADR-018

## ADR-017
**Title**: Route Guards
**Status**: Accepted
**Date**: 2026-08-01
**Context**: Unauthenticated users should not access the dashboard, and onboarded users shouldn't see the login screen.
**Decision**: Implement global route guards via `go_router`'s `redirect` callback, observing an `AuthState` provider.
**Rationale**: Centralized route guarding prevents security bypasses and keeps the navigation logic out of individual UI screens.
**Alternatives Considered**: Checking auth state on every screen's `initState` (rejected, highly error-prone).
**Consequences**: The router depends on the Authentication state, requiring careful dependency wiring.
**Future Considerations**: Role-based access control (RBAC) guards.
**Related Documents**: ADR-016

## ADR-018
**Title**: Deep Linking
**Status**: Accepted
**Date**: 2026-08-01
**Context**: Marketing campaigns and push notifications require launching the app directly to specific screens.
**Decision**: Configure iOS Universal Links and Android App Links targeting `go_router` path definitions.
**Rationale**: Native deep linking vastly improves user acquisition and retention UX compared to custom URL schemes.
**Alternatives Considered**: Custom URI schemes like `nutriai://` (rejected as they prompt annoying OS warnings and can be hijacked).
**Consequences**: Requires hosting `.well-known/apple-app-site-association` and `assetlinks.json` on a production domain.
**Future Considerations**: Deferred deep linking (handling links after initial app installation).
**Related Documents**: ADR-016
