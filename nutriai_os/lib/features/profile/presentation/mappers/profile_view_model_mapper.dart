import '../../../auth/domain/entities/user_entity.dart';
import '../../../../core/network/network_config.dart';
import '../../domain/models/unit_preferences.dart';
import '../constants/profile_strings.dart';
import '../models/profile_view_model.dart';

class ProfileViewModelMapper {
  /// Extracts initials from a user's display name deterministically.
  /// Examples:
  /// - "John Doe" -> "JD"
  /// - "John" -> "J"
  /// - "Alice Bob Charlie" -> "AB"
  /// - "  Jane   Smith  " -> "JS"
  /// - null / empty / whitespace -> "?"
  static String extractInitials(String? name) {
    if (name == null || name.trim().isEmpty) return '?';
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return '?';
    if (parts.length == 1) {
      return parts[0][0].toUpperCase();
    }
    return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
  }

  /// Safely masks user ID for display.
  /// Handles null, empty, short IDs cleanly.
  static String maskUserId(String? id) {
    if (id == null || id.isEmpty) return '—';
    if (id.length <= 8) return id;
    return '${id.substring(0, 4)}...${id.substring(id.length - 4)}';
  }

  /// Maps domain user entity and profile state into an immutable presentation view model.
  static ProfileViewModel mapToViewModel({
    required UserEntity? user,
    required UnitPreferences preferences,
    required bool isLoggingOut,
    String appVersion = ProfileStrings.defaultAppVersion,
    String buildNumber = ProfileStrings.defaultBuildNumber,
  }) {
    final isAuthenticated = user != null;
    final displayName = user?.displayName ?? (isAuthenticated ? user.email : ProfileStrings.unauthenticatedUser);
    final email = user?.email ?? ProfileStrings.unauthenticatedEmail;
    final initials = extractInitials(displayName);
    final maskedId = maskUserId(user?.id.value);

    final String accountStatus;
    if (!isAuthenticated) {
      accountStatus = 'Unauthenticated';
    } else if (user.isEmailVerified) {
      accountStatus = ProfileStrings.activeStatus;
    } else {
      accountStatus = ProfileStrings.unverifiedStatus;
    }

    final envName = NetworkConfig.environment.name.toUpperCase();

    return ProfileViewModel(
      displayName: displayName,
      email: email,
      initials: initials,
      maskedUserId: maskedId,
      accountStatus: accountStatus,
      isEmailVerified: user?.isEmailVerified ?? false,
      weightUnit: preferences.weightUnit,
      energyUnit: preferences.energyUnit,
      appVersion: appVersion,
      buildNumber: buildNumber,
      environment: envName,
      isLoggingOut: isLoggingOut,
      isAuthenticated: isAuthenticated,
    );
  }
}
