class QuickActionViewModel {
  const QuickActionViewModel({
    required this.label,
    required this.iconCode,
    this.enabled = true,
  });
  final String label;
  final String iconCode;
  final bool enabled;
}
