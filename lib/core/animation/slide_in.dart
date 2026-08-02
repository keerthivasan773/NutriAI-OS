import 'package:flutter/material.dart';
import '../design_system/tokens/app_motion.dart';

class SlideIn extends StatefulWidget {
  final Widget child;
  final Duration? duration;
  final Curve? curve;
  final Offset begin;

  const SlideIn({
    super.key,
    required this.child,
    this.duration,
    this.curve,
    this.begin = const Offset(0, 0.1),
  });

  @override
  State<SlideIn> createState() => _SlideInState();
}

class _SlideInState extends State<SlideIn> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<Offset> _animation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: widget.duration ?? AppMotion.durationNormal,
    );
    _animation = Tween<Offset>(begin: widget.begin, end: Offset.zero).animate(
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
    return SlideTransition(position: _animation, child: widget.child);
  }
}
