# Environment Configuration

## Overview
NutriAI OS uses compile-time `--dart-define` values to switch environments. This avoids runtime penalties and ensures mock vs. real backend provider selection happens exclusively at the dependency injection boundary.

## Environments

| Environment Name | Description | Default Base URL |
| :--- | :--- | :--- |
| `mock` | Default fallback. Uses local Dart mock implementations. | `https://api.mock-nutriai.local` |
| `dev` / `development` | Real backend, local development. | `http://localhost:3000/api/v1` |
| `stg` / `staging` | Real backend, staging server. | `https://staging-api.nutriai.com/api/v1` |
| `prod` / `production`| Real backend, production server. | `https://api.nutriai.com/api/v1` |

## Usage
Provide the environment and base URL during compilation or run:

```bash
# Run with Mock (Default)
flutter run

# Run Development
flutter run --dart-define=API_ENVIRONMENT=dev

# Run Staging with custom URL
flutter run --dart-define=API_ENVIRONMENT=stg --dart-define=API_BASE_URL=https://my-stg.nutriai.com/api/v1
```

## Security Restrictions
- **No Secrets**: Never put database credentials, JWT secrets, private API keys, or server credentials in Flutter source code.
- **Base URL**: `API_BASE_URL` is treated as standard configuration, not a secret.

## Development Workflow
- During active feature development (when the backend is unavailable or not yet implemented), use `mock`.
- The `NetworkConfig` resolves to `mock` if the provided environment string is invalid, ensuring fail-safe compilation.

## Testing Workflow
- Unit and widget tests run without `--dart-define` by default, resolving to `mock`.
- The `NetworkConfig` is designed with `@visibleForTesting` methods to validate resolution logic deterministically.
- **Current API Status**: All current endpoints mapped to `RemoteDataSource` implementations are **PROVISIONAL** and must be finalized with the backend contract.
