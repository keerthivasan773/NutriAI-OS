import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/design_system/tokens/app_breakpoints.dart';
import '../../../../core/design_system/widgets/primary_scaffold.dart';
import '../components/adaptive_app_bar.dart';
import '../components/shell_bottom_navigation.dart';
import '../constants/shell_strings.dart';

class AppShell extends StatelessWidget {
  const AppShell({super.key, required this.navigationShell});
  final StatefulNavigationShell navigationShell;

  String _getTitleForIndex(int index) {
    switch (index) {
      case 0:
        return ShellStrings.dashboard;
      case 1:
        return ShellStrings.nutrition;
      case 2:
        return ShellStrings.workout;
      case 3:
        return ShellStrings.health;
      case 4:
        return ShellStrings.profile;
      default:
        return ShellStrings.dashboard;
    }
  }

  void _onTabSelected(int index) {
    navigationShell.goBranch(
      index,
      initialLocation: index == navigationShell.currentIndex,
    );
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.of(context).size.width;
    final isDesktop = screenWidth >= AppBreakpoints.desktop;

    return PrimaryScaffold(
      appBar: AdaptiveAppBar(
        title: _getTitleForIndex(navigationShell.currentIndex),
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: AppBreakpoints.tablet),
          child: navigationShell,
        ),
      ),
      bottomNavigationBar: isDesktop
          ? null
          : ShellBottomNavigation(
              currentIndex: navigationShell.currentIndex,
              onTabSelected: _onTabSelected,
            ),
    );
  }
}
