import 'package:flutter/material.dart';
import '../tokens/app_colors.dart';
import '../tokens/app_typography.dart';
import '../tokens/app_radius.dart';
import '../tokens/app_motion.dart';
import '../tokens/app_spacing.dart';
import 'app_button.dart';

class AppTextField extends StatefulWidget {
  // Reuse enum for state semantics

  const AppTextField({
    super.key,
    required this.label,
    this.hint,
    this.errorText,
    this.obscureText = false,
    this.keyboardType = TextInputType.text,
    this.suffixIcon,
    this.focusNode,
    this.controller,
    this.onChanged,
    this.onSubmitted,
    this.state = ButtonState.idle,
  });
  final String label;
  final String? hint;
  final String? errorText;
  final bool obscureText;
  final TextInputType keyboardType;
  final Widget? suffixIcon;
  final FocusNode? focusNode;
  final TextEditingController? controller;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final ButtonState state;

  @override
  State<AppTextField> createState() => _AppTextFieldState();
}

class _AppTextFieldState extends State<AppTextField> {
  late FocusNode _focusNode;

  @override
  void initState() {
    super.initState();
    _focusNode = widget.focusNode ?? FocusNode();
    _focusNode.addListener(() {
      setState(() {});
    });
  }

  @override
  void dispose() {
    if (widget.focusNode == null) {
      _focusNode.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bool isError =
        widget.errorText != null || widget.state == ButtonState.error;
    final bool isDisabled = widget.state == ButtonState.disabled ||
        widget.state == ButtonState.loading;
    final bool isFocused = _focusNode.hasFocus;

    Color getBorderColor() {
      if (isError) return AppColors.error;
      if (isDisabled) return AppColors.outline.withValues(alpha: 0.3);
      if (isFocused) return AppColors.primary;
      return AppColors.outline;
    }

    return Semantics(
      textField: true,
      label: widget.label,
      hint: widget.hint,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            widget.label,
            style: AppTypography.labelMedium.copyWith(
              color:
                  isDisabled ? AppColors.textDisabled : AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          AnimatedContainer(
            duration: AppMotion.durationFast,
            curve: AppMotion.curveStandard,
            height: 48.0, // WCAG touch target
            decoration: BoxDecoration(
              color: isDisabled ? AppColors.surfaceVariant : AppColors.surface,
              borderRadius: BorderRadius.circular(AppRadius.sm),
              border: Border.all(
                color: getBorderColor(),
                width: isFocused ? 2 : 1,
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: widget.controller,
                    focusNode: _focusNode,
                    obscureText: widget.obscureText,
                    keyboardType: widget.keyboardType,
                    enabled: !isDisabled,
                    onChanged: widget.onChanged,
                    onFieldSubmitted: widget.onSubmitted,
                    style: AppTypography.bodyLarge.copyWith(
                      color: isDisabled
                          ? AppColors.textDisabled
                          : AppColors.textPrimary,
                    ),
                    decoration: InputDecoration(
                      hintText: widget.hint,
                      hintStyle: AppTypography.bodyLarge.copyWith(
                        color: AppColors.textSecondary,
                      ),
                      border: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.md,
                        vertical: 0,
                      ),
                      isDense: true,
                    ),
                  ),
                ),
                if (widget.suffixIcon != null) widget.suffixIcon!,
              ],
            ),
          ),
          if (isError && widget.errorText != null) ...[
            const SizedBox(height: AppSpacing.xs),
            Text(
              widget.errorText!,
              style: AppTypography.labelSmall.copyWith(color: AppColors.error),
            ),
          ],
        ],
      ),
    );
  }
}
