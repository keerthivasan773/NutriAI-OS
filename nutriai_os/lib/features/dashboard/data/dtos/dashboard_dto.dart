class DailyProgressDTO {
  const DailyProgressDTO({
    required this.caloriesConsumed,
    required this.caloriesGoal,
  });

  factory DailyProgressDTO.fromJson(Map<String, dynamic> json) {
    return DailyProgressDTO(
      caloriesConsumed: (json['caloriesConsumed'] as num?)?.toDouble() ??
          (json['consumed'] as num?)?.toDouble() ??
          (json['calories'] as num?)?.toDouble() ??
          0.0,
      caloriesGoal: (json['caloriesGoal'] as num?)?.toDouble() ??
          (json['goal'] as num?)?.toDouble() ??
          (json['target'] as num?)?.toDouble() ??
          0.0,
    );
  }

  final double caloriesConsumed;
  final double caloriesGoal;

  Map<String, dynamic> toJson() => {
        'caloriesConsumed': caloriesConsumed,
        'caloriesGoal': caloriesGoal,
      };
}

class MetricDTO {
  const MetricDTO({
    required this.title,
    required this.value,
    required this.unit,
    required this.iconCode,
    this.trend,
    this.limit,
  });

  factory MetricDTO.fromJson(Map<String, dynamic> json) {
    return MetricDTO(
      title: (json['title'] as String?) ?? '',
      value: (json['value'] as num?)?.toDouble() ?? 0.0,
      unit: (json['unit'] as String?) ?? '',
      iconCode: (json['iconCode'] as String?) ??
          (json['icon_code'] as String?) ??
          (json['icon'] as String?) ??
          '',
      trend: json['trend'] as String?,
      limit: (json['limit'] as num?)?.toDouble() ??
          (json['max'] as num?)?.toDouble(),
    );
  }

  final String title;
  final double value;
  final String unit;
  final String iconCode;
  final String? trend;
  final double? limit;

  Map<String, dynamic> toJson() => {
        'title': title,
        'value': value,
        'unit': unit,
        'iconCode': iconCode,
        if (trend != null) 'trend': trend,
        if (limit != null) 'limit': limit,
      };
}

class GoalDTO {
  const GoalDTO({
    required this.title,
    required this.subtitle,
    required this.isCompleted,
  });

  factory GoalDTO.fromJson(Map<String, dynamic> json) {
    return GoalDTO(
      title: (json['title'] as String?) ?? '',
      subtitle: (json['subtitle'] as String?) ??
          (json['description'] as String?) ??
          '',
      isCompleted: (json['isCompleted'] as bool?) ??
          (json['is_completed'] as bool?) ??
          (json['completed'] as bool?) ??
          false,
    );
  }

  final String title;
  final String subtitle;
  final bool isCompleted;

  Map<String, dynamic> toJson() => {
        'title': title,
        'subtitle': subtitle,
        'isCompleted': isCompleted,
      };
}

class WeeklySummaryDTO {
  const WeeklySummaryDTO({required this.summaryText});

  factory WeeklySummaryDTO.fromJson(Map<String, dynamic> json) {
    return WeeklySummaryDTO(
      summaryText: (json['summaryText'] as String?) ??
          (json['summary_text'] as String?) ??
          (json['summary'] as String?) ??
          (json['text'] as String?) ??
          '',
    );
  }

  final String summaryText;

  Map<String, dynamic> toJson() => {
        'summaryText': summaryText,
      };
}

class DashboardDTO {
  const DashboardDTO({
    required this.userName,
    required this.avatarUrl,
    this.dailyProgress,
    required this.metrics,
    required this.goals,
    required this.weeklySummary,
  });

  factory DashboardDTO.fromJson(Map<String, dynamic> json) {
    // Unpack data envelope if present
    final data = json['data'] is Map<String, dynamic>
        ? json['data'] as Map<String, dynamic>
        : json;

    DailyProgressDTO? progress;
    if (data['dailyProgress'] is Map<String, dynamic>) {
      progress = DailyProgressDTO.fromJson(
        data['dailyProgress'] as Map<String, dynamic>,
      );
    } else if (data['caloriesConsumed'] != null ||
        data['caloriesGoal'] != null ||
        data['consumedCalories'] != null) {
      progress = DailyProgressDTO.fromJson(data);
    }

    final rawMetrics = data['metrics'];
    final metricsList = rawMetrics is List
        ? rawMetrics
            .whereType<Map<String, dynamic>>()
            .map(MetricDTO.fromJson)
            .toList()
        : const <MetricDTO>[];

    final rawGoals = data['goals'];
    final goalsList = rawGoals is List
        ? rawGoals
            .whereType<Map<String, dynamic>>()
            .map(GoalDTO.fromJson)
            .toList()
        : const <GoalDTO>[];

    WeeklySummaryDTO summary;
    if (data['weeklySummary'] is Map<String, dynamic>) {
      summary = WeeklySummaryDTO.fromJson(
        data['weeklySummary'] as Map<String, dynamic>,
      );
    } else if (data['weeklySummary'] is String) {
      summary = WeeklySummaryDTO(summaryText: data['weeklySummary'] as String);
    } else if (data['summary'] is String) {
      summary = WeeklySummaryDTO(summaryText: data['summary'] as String);
    } else {
      summary = const WeeklySummaryDTO(summaryText: '');
    }

    return DashboardDTO(
      userName: (data['userName'] as String?) ??
          (data['name'] as String?) ??
          (data['username'] as String?) ??
          '',
      avatarUrl: (data['avatarUrl'] as String?) ??
          (data['avatar_url'] as String?) ??
          (data['avatar'] as String?) ??
          '',
      dailyProgress: progress,
      metrics: metricsList,
      goals: goalsList,
      weeklySummary: summary,
    );
  }

  final String userName;
  final String avatarUrl;
  final DailyProgressDTO? dailyProgress;
  final List<MetricDTO> metrics;
  final List<GoalDTO> goals;
  final WeeklySummaryDTO weeklySummary;

  Map<String, dynamic> toJson() => {
        'userName': userName,
        'avatarUrl': avatarUrl,
        if (dailyProgress != null) 'dailyProgress': dailyProgress!.toJson(),
        'metrics': metrics.map((m) => m.toJson()).toList(),
        'goals': goals.map((g) => g.toJson()).toList(),
        'weeklySummary': weeklySummary.toJson(),
      };
}
