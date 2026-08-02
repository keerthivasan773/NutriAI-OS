import 'package:flutter/material.dart';
import '../constants/shell_strings.dart';
import '../constants/shell_icons.dart';

class ShellBottomNavigation extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onTabSelected;

  const ShellBottomNavigation({
    super.key,
    required this.currentIndex,
    required this.onTabSelected,
  });

  @override
  Widget build(BuildContext context) {
    return NavigationBar(
      selectedIndex: currentIndex,
      onDestinationSelected: onTabSelected,
      destinations: const [
        NavigationDestination(
          icon: Icon(ShellIcons.dashboard),
          selectedIcon: Icon(ShellIcons.dashboardSelected),
          label: ShellStrings.dashboard,
        ),
        NavigationDestination(
          icon: Icon(ShellIcons.nutrition),
          selectedIcon: Icon(ShellIcons.nutritionSelected),
          label: ShellStrings.nutrition,
        ),
        NavigationDestination(
          icon: Icon(ShellIcons.workout),
          selectedIcon: Icon(ShellIcons.workoutSelected),
          label: ShellStrings.workout,
        ),
        NavigationDestination(
          icon: Icon(ShellIcons.health),
          selectedIcon: Icon(ShellIcons.healthSelected),
          label: ShellStrings.health,
        ),
        NavigationDestination(
          icon: Icon(ShellIcons.profile),
          selectedIcon: Icon(ShellIcons.profileSelected),
          label: ShellStrings.profile,
        ),
      ],
    );
  }
}
