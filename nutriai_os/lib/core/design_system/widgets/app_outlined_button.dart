import 'package:flutter/material.dart';
import '../tokens/app_colors.dart';
import '../tokens/app_typography.dart';
import '../tokens/app_radius.dart';
import '../tokens/app_motion.dart';
import 'app_button.dart'; // for ButtonState

class AppOutlinedButton extends StatefulWidget {
  const AppOutlinedButton({
    super.key,
    required this.text,
    this.onPressed,
    this.state = ButtonState.idle,
    this.isFullWidth = true,
    this.iconWidget,
  });
  final String text;
  final VoidCallback? onPressed;
  final ButtonState state;
  final bool isFullWidth;
  final Widget? iconWidget;

  @override
  State<AppOutlinedButton> createState() => _AppOutlinedButtonState();
}

class _AppOutlinedButtonState extends State<AppOutlinedButton> {
  bool _isHovered = false;
  bool _isPressed = false;

  bool get _isDisabled =>
      widget.state == ButtonState.disabled ||
      widget.state == ButtonState.loading ||
      widget.onPressed == null;

  @override
  Widget build(BuildContext context) {
    Color getBorderColor() {
      if (_isDisabled) return AppColors.outline.withValues(alpha: 0.5);
      if (_isHovered) return AppColors.primary;
      return AppColors.outline;
    }

    Color getTextColor() {
      if (_isDisabled) return AppColors.textDisabled;
      if (_isPressed) return AppColors.primaryContainer;
      return AppColors.textPrimary;
    }

    Color getBackgroundColor() {
      if (_isPressed) return AppColors.primary.withValues(alpha: 0.1);
      if (_isHovered) return AppColors.surfaceVariant.withValues(alpha: 0.5);
      return Colors.transparent;
    }

    Widget content;
    if (widget.state == ButtonState.loading) {
      content = SizedBox(
        width: 24,
        height: 24,
        child: CircularProgressIndicator(
          color: getTextColor(),
          strokeWidth: 2.5,
        ),
      );
    } else {
      content = Row(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (widget.iconWidget != null) ...[
            widget.iconWidget!,
            const SizedBox(width: 12),
          ],
          Text(
            widget.text,
            style: AppTypography.labelLarge.copyWith(color: getTextColor()),
          ),
        ],
      );
    }

    return Semantics(
      button: true,
      enabled: !_isDisabled,
      label: widget.text,
      child: FocusableActionDetector(
        onShowHoverHighlight: (v) => setState(() => _isHovered = v),
        mouseCursor: _isDisabled
            ? SystemMouseCursors.forbidden
            : SystemMouseCursors.click,
        child: GestureDetector(
          onTapDown: (_) => setState(() => _isPressed = true),
          onTapUp: (_) => setState(() => _isPressed = false),
          onTapCancel: () => setState(() => _isPressed = false),
          onTap: _isDisabled ? null : widget.onPressed,
          child: AnimatedContainer(
            duration: AppMotion.durationFast,
            curve: AppMotion.curveStandard,
            height: 48.0, // WCAG 2.2 AA constraint
            width: widget.isFullWidth ? double.infinity : null,
            padding: const EdgeInsets.symmetric(horizontal: 24),
            decoration: BoxDecoration(
              color: getBackgroundColor(),
              borderRadius: BorderRadius.circular(AppRadius.circular),
              border: Border.all(color: getBorderColor(), width: 1.5),
            ),
            alignment: Alignment.center,
            child: content,
          ),
        ),
      ),
    );
  }
}
