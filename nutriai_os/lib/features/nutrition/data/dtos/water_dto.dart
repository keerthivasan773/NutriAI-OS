class WaterDTO {
  const WaterDTO({
    required this.amount,
    required this.unit,
    required this.timestamp,
  });

  factory WaterDTO.fromJson(Map<String, dynamic> json) => WaterDTO(
        amount: (json['amount'] as num).toDouble(),
        unit: json['unit'] as String,
        timestamp: DateTime.parse(json['timestamp'] as String),
      );
  final double amount;
  final String unit;
  final DateTime timestamp;

  Map<String, dynamic> toJson() => {
        'amount': amount,
        'unit': unit,
        'timestamp': timestamp.toIso8601String(),
      };
}
