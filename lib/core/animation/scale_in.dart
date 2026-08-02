import 'package:flutter/material.dart';
import '../design_system/tokens/app_motion.dart';

class ScaleIn extends StatefulWidget {
  final Widget child;
  final Duration? duration;
  final Curve? curve;
  final double begin;

  const ScaleIn({
    super.key,
    required this.child,
    this.duration,
    this.curve,
    this.begin = 0.8,
  });

  @override
  State<ScaleIn> createState() => _ScaleInState();
}

class _ScaleInState extends State<ScaleIn> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _animation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: widget.duration ?? AppMotion.durationNormal,
    );
    _animation = Tween<double>(begin: widget.begin, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: widget.curve ?? AppMotion.curveEntrance,
      ),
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
    if (widget.duration == Duration.zero) {
      return widget.child;
    }
    return ScaleTransition(scale: _animation, child: widget.child);
  }
}
