import 'package:flutter/animation.dart';

/// Centralized motion and animation tokens for NutriAI OS.
class AppMotion {
  const AppMotion._();

  // Durations
  static const Duration fast = Duration(milliseconds: 150);
  static const Duration normal = Duration(milliseconds: 300);
  static const Duration slow = Duration(milliseconds: 500);

  // Curves
  static const Curve emphasizedDecelerate = Curves.easeOutQuart;
  static const Curve emphasizedAccelerate = Curves.easeInQuart;
  static const Curve standard = Curves.easeInOut;

  // Compatibility aliases
  static const Duration durationFast = fast;
  static const Duration durationNormal = normal;
  static const Duration durationSlow = slow;
  static const Curve curveEntrance = emphasizedDecelerate;
  static const Curve curveStandard = standard;
}
