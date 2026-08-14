import 'bootstrap/bootstrap.dart';
import 'app/app.dart';

import 'core/network/network_providers.dart';
import 'features/auth/presentation/providers/auth_providers.dart';

void main() {
  bootstrap(
    () => const NutriAIApp(),
    overrides: [
      coreAccessTokenProvider
          .overrideWith((ref) => ref.read(interceptorTokenProvider)),
    ],
  );
}
