import 'package:flutter/material.dart';

/// Utility class for checking and managing accessibility features.
class AccessibilityUtils {
  const AccessibilityUtils._();

  /// Checks if screen reader (semantics) is enabled.
  static bool isScreenReaderEnabled(BuildContext context) {
    return MediaQuery.accessibleNavigationOf(context);
  }

  /// Checks if bold text is requested by the OS.
  static bool isBoldTextEnabled(BuildContext context) {
    return MediaQuery.boldTextOf(context);
  }
}
