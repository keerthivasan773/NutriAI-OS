class WaterViewModel {
  const WaterViewModel({
    required this.consumedLiters,
    required this.goalLiters,
    this.recentLogText,
  });
  final double consumedLiters;
  final double goalLiters;
  final String? recentLogText;
}
