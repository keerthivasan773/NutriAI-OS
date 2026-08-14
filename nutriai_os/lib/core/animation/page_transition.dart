import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../design_system/tokens/app_motion.dart';

CustomTransitionPage<T> buildPageTransition<T>({
  required Widget child,
  Duration? duration,
}) {
  return CustomTransitionPage<T>(
    child: child,
    transitionDuration: duration ?? AppMotion.durationNormal,
    transitionsBuilder: (context, animation, secondaryAnimation, child) {
      if (duration == Duration.zero) return child;
      return FadeTransition(
        opacity: CurveTween(curve: AppMotion.curveStandard).animate(animation),
        child: child,
      );
    },
  );
}
