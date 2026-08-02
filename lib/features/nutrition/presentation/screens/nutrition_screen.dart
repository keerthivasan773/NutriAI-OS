import 'package:flutter/material.dart';
import '../../shell/presentation/components/placeholder_feature_page.dart';
import '../../shell/presentation/constants/shell_strings.dart';
import '../../shell/presentation/constants/shell_icons.dart';

class NutritionScreen extends StatelessWidget {
  const NutritionScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const PlaceholderFeaturePage(
      title: ShellStrings.nutrition,
      icon: ShellIcons.nutritionSelected,
    );
  }
}
