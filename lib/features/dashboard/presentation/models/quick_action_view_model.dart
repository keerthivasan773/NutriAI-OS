class QuickActionViewModel {
  final String label;
  final String iconCode;
  final bool enabled;

  const QuickActionViewModel({
    required this.label,
    required this.iconCode,
    this.enabled = true,
  });
}
