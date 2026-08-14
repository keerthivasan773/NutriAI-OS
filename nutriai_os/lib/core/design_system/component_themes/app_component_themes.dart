import 'package:flutter/material.dart';
import '../tokens/app_colors.dart';
import '../tokens/app_typography.dart';
import '../tokens/app_radius.dart';
import '../tokens/app_spacing.dart';

/// Centralized component theme builder for NutriAI OS.
class AppComponentThemes {
  const AppComponentThemes._();

  static ElevatedButtonThemeData get elevatedButtonTheme =>
      ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.primary,
          foregroundColor: AppColors.textPrimaryDark,
          textStyle: AppTypography.labelLarge,
          shape: const RoundedRectangleBorder(
            borderRadius: AppRadius.borderRadiusMd,
          ),
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.lg,
            vertical: AppSpacing.md,
          ),
        ),
      );

  static InputDecorationTheme get inputDecorationTheme =>
      const InputDecorationTheme(
        border: OutlineInputBorder(
          borderRadius: AppRadius.borderRadiusSm,
          borderSide: BorderSide(color: AppColors.primaryLight),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: AppRadius.borderRadiusSm,
          borderSide: BorderSide(color: AppColors.textSecondaryLight),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: AppRadius.borderRadiusSm,
          borderSide: BorderSide(color: AppColors.primary),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: AppRadius.borderRadiusSm,
          borderSide: BorderSide(color: AppColors.error),
        ),
        contentPadding: EdgeInsets.symmetric(
          horizontal: AppSpacing.md,
          vertical: AppSpacing.md,
        ),
        labelStyle: AppTypography.bodyMedium,
      );

  static CardThemeData get cardTheme => const CardThemeData(
        elevation: 1, // Will map to AppElevation in UI
        shape: RoundedRectangleBorder(borderRadius: AppRadius.borderRadiusLg),
        color: AppColors.surfaceLight,
        margin: EdgeInsets.zero,
      );

  static AppBarTheme get appBarTheme => AppBarTheme(
        backgroundColor: AppColors.backgroundLight,
        foregroundColor: AppColors.textPrimaryLight,
        elevation: 0,
        centerTitle: true,
        titleTextStyle: AppTypography.h3.copyWith(
          color: AppColors.textPrimaryLight,
        ),
      );

  // Note: Add NavigationBar, Dialog, BottomSheet, SnackBar, ProgressIndicator, Chip themes here similarly.
}
