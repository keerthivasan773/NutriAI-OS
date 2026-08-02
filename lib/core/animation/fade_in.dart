import 'package:flutter/material.dart';
import '../design_system/tokens/app_motion.dart';

class FadeIn extends StatefulWidget {
  final Widget child;
  final Duration? duration;
  final Curve? curve;

  const FadeIn({
    super.key,
    required this.child,
    this.duration,
    this.curve,
  });

  @override
  State<FadeIn> createState() => _FadeInState();
}

class _FadeInState extends State<FadeIn> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _animation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: widget.duration ?? AppMotion.durationNormal,
    );
    _animation = CurvedAnimation(
      parent: _controller,
      curve: widget.curve ?? AppMotion.curveEntrance,
    );
    _controller.forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // If duration is 0 (e.g. for Golden tests), snap to 1.0 immediately
    if (widget.duration == Duration.zero) {
      return widget.child;
    }
    return FadeTransition(opacity: _animation, child: widget.child);
  }
}
