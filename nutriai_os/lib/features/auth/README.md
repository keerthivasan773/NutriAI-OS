# Authentication Feature

This module handles identity management, session orchestration, and authentication flows following Clean Architecture principles.

## Architecture

- **Domain**: Contains `AuthEntity`, `SessionEntity`, `Validators`, and `UseCases`.
- **Application**: Contains `SessionCoordinator` for token lifecycle management.
- **Data**: Contains `RemoteAuthenticationDataSource` (with mock simulation) and `LocalAuthenticationDataSource`.
- **Presentation**: Riverpod controllers (`AuthenticationController`) and pure UI screens.
