import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../health_providers.dart';
import '../widgets/health_summary_card.dart';

class HealthScreen extends ConsumerWidget {
  const HealthScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final healthState = ref.watch(healthControllerProvider);
    final controller = ref.read(healthControllerProvider.notifier);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Health Integration'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => controller.loadDailySummary(),
          ),
        ],
      ),
      body: healthState.isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              child: Column(
                children: [
                  if (healthState.errorMessage != null) ...[
                    Padding(
                      padding: const EdgeInsets.all(16),
                      child: MaterialBanner(
                        content: Text(healthState.errorMessage!),
                        actions: [
                          TextButton(
                            onPressed: () => controller.loadDailySummary(),
                            child: const Text('Retry'),
                          ),
                        ],
                      ),
                    ),
                  ],
                  HealthSummaryCard(
                    summary: healthState.summary,
                    onRequestPermission: () => controller.requestPermissions(),
                  ),
                ],
              ),
            ),
    );
  }
}
