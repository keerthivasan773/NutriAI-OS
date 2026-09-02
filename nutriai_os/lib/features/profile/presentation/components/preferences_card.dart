import 'package:flutter/material.dart';
import '../../../../core/design_system/widgets/app_card.dart';
import '../../../../core/design_system/tokens/app_colors.dart';
import '../../../../core/design_system/tokens/app_typography.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../../../../core/design_system/tokens/app_radius.dart';
import '../../domain/models/unit_preferences.dart';
import '../constants/profile_strings.dart';

class PreferencesCard extends StatelessWidget {
  const PreferencesCard({
    super.key,
    required this.selectedWeightUnit,
    required this.selectedEnergyUnit,
    required this.onWeightUnitChanged,
    required this.onEnergyUnitChanged,
  });

  final WeightUnit selectedWeightUnit;
  final EnergyUnit selectedEnergyUnit;
  final ValueChanged<WeightUnit> onWeightUnitChanged;
  final ValueChanged<EnergyUnit> onEnergyUnitChanged;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildPreferenceRow(
            label: ProfileStrings.weightUnitLabel,
            control: _buildSegmentedToggle<WeightUnit>(
              values: WeightUnit.values,
              selectedValue: selectedWeightUnit,
              labelBuilder: (unit) => unit.label,
              onSelected: onWeightUnitChanged,
            ),
          ),
          const Divider(height: AppSpacing.lg, color: AppColors.surfaceVariant),
          _buildPreferenceRow(
            label: ProfileStrings.energyUnitLabel,
            control: _buildSegmentedToggle<EnergyUnit>(
              values: EnergyUnit.values,
              selectedValue: selectedEnergyUnit,
              labelBuilder: (unit) => unit.label,
              onSelected: onEnergyUnitChanged,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPreferenceRow({
    required String label,
    required Widget control,
  }) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Expanded(
          child: Text(
            label,
            style: AppTypography.bodyMedium.copyWith(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w500,
            ),
          ),
        ),
        const SizedBox(width: AppSpacing.sm),
        control,
      ],
    );
  }

  Widget _buildSegmentedToggle<T>({
    required List<T> values,
    required T selectedValue,
    required String Function(T) labelBuilder,
    required ValueChanged<T> onSelected,
  }) {
    return Container(
      height: 36,
      padding: const EdgeInsets.all(2),
      decoration: BoxDecoration(
        color: AppColors.surfaceVariant,
        borderRadius: BorderRadius.circular(AppRadius.md),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: values.map((val) {
          final isSelected = val == selectedValue;
          return GestureDetector(
            onTap: () => onSelected(val),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 150),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
              decoration: BoxDecoration(
                color: isSelected ? AppColors.primary : Colors.transparent,
                borderRadius: BorderRadius.circular(AppRadius.sm),
              ),
              alignment: Alignment.center,
              child: Text(
                labelBuilder(val),
                style: AppTypography.labelMedium.copyWith(
                  color: isSelected
                      ? AppColors.onPrimary
                      : AppColors.textSecondary,
                  fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}
