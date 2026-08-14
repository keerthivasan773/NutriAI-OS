import 'package:flutter/material.dart';

/// Centralized color tokens for NutriAI OS.
/// All colors must be accessed through this class.
class AppColors {
  const AppColors._();

  // Primary palette
  static const Color primary = Color(0xFF1F2937); // Calm, minimal dark
  static const Color primaryLight = Color(0xFF4B5563);
  static const Color primaryDark = Color(0xFF111827);

  // Background palette
  static const Color backgroundLight = Color(0xFFF9FAFB);
  static const Color surfaceLight = Color(0xFFFFFFFF);
  static const Color backgroundDark = Color(0xFF111827);
  static const Color surfaceDark = Color(0xFF1F2937);

  // Semantic palette
  static const Color success = Color(0xFF10B981);
  static const Color warning = Color(0xFFF59E0B);
  static const Color error = Color(0xFFEF4444);
  static const Color info = Color(0xFF3B82F6);

  // Text palette
  static const Color textPrimaryLight = Color(0xFF111827);
  static const Color textSecondaryLight = Color(0xFF6B7280);
  static const Color textPrimaryDark = Color(0xFFF9FAFB);
  static const Color textSecondaryDark = Color(0xFF9CA3AF);

  // Missing material 3 / semantic tokens
  static const Color surfaceVariant = Color(0xFFE5E7EB);
  static const Color textDisabled = Color(0xFF9CA3AF);
  static const Color onPrimaryContainer = Color(0xFF111827);
  static const Color primaryContainer = Color(0xFFF3F4F6);
  static const Color onPrimary = Color(0xFFFFFFFF);
  static const Color outline = Color(0xFFD1D5DB);
  static const Color background = backgroundLight;
  static const Color surface = surfaceLight;
  static const Color textSecondary = textSecondaryLight;
  static const Color textPrimary = textPrimaryLight;
}
