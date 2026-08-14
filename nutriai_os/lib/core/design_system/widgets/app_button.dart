import 'package:flutter/material.dart';
import '../tokens/app_colors.dart';
import '../tokens/app_typography.dart';
import '../tokens/app_radius.dart';
import '../tokens/app_motion.dart';

enum ButtonState {
  idle,
  hover,
  focused,
  pressed,
  disabled,
  loading,
  success,
  error,
}

class AppButton extends StatefulWidget {
  const AppButton({
    super.key,
    required this.text,
    this.onPressed,
    this.state = ButtonState.idle,
    this.isFullWidth = true,
    this.icon,
  });
  final String text;
  final VoidCallback? onPressed;
  final ButtonState state;
  final bool isFullWidth;
  final IconData? icon;

  @override
  State<AppButton> createState() => _AppButtonState();
}

class _AppButtonState extends State<AppButton> {
  bool _isHovered = false;
  bool _isPressed = false;

  bool get _isDisabled =>
      widget.state == ButtonState.disabled ||
      widget.state == ButtonState.loading ||
      widget.onPressed == null;

  @override
  Widget build(BuildContext context) {
    Color getBackgroundColor() {
      if (_isDisabled) return AppColors.surfaceVariant;
      if (widget.state == ButtonState.success) return AppColors.success;
      if (widget.state == ButtonState.error) return AppColors.error;
      if (_isPressed) return AppColors.primaryContainer;
      if (_isHovered) return AppColors.primary.withValues(alpha: 0.9);
      return AppColors.primary;
    }

    Color getTextColor() {
      if (_isDisabled) return AppColors.textDisabled;
      if (widget.state == ButtonState.success ||
          widget.state == ButtonState.error) {
        return AppColors.surface;
      }
      if (_isPressed) return AppColors.onPrimaryContainer;
      return AppColors.onPrimary;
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
          if (widget.icon != null) ...[
            Icon(widget.icon, color: getTextColor(), size: 20),
            const SizedBox(width: 8),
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
              border: widget.state == ButtonState.focused
                  ? Border.all(color: AppColors.primary, width: 2)
                  : null,
            ),
            alignment: Alignment.center,
            child: content,
          ),
        ),
      ),
    );
  }
}
