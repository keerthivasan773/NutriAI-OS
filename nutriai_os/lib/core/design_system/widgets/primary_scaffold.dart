import 'package:flutter/material.dart';
import '../tokens/app_colors.dart';
import '../tokens/app_breakpoints.dart';

class PrimaryScaffold extends StatelessWidget {
  const PrimaryScaffold({
    super.key,
    required this.body,
    this.appBar,
    this.bottomNavigationBar,
    this.centerContent = true,
  });
  final Widget body;
  final PreferredSizeWidget? appBar;
  final Widget? bottomNavigationBar;
  final bool centerContent;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: appBar,
      bottomNavigationBar: bottomNavigationBar,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final isTablet = constraints.maxWidth >= AppBreakpoints.tablet;
            final double horizontalPadding =
                isTablet ? (constraints.maxWidth - 480) / 2 : 24.0;

            Widget content = Padding(
              padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
              child: body,
            );

            if (centerContent) {
              return Center(child: content);
            }
            return content;
          },
        ),
      ),
    );
  }
}
