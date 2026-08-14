import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nutriai_os/features/sync/data/datasources/sync_engine.dart';
import 'package:nutriai_os/features/sync/presentation/sync_providers.dart';

class SyncStatusBadge extends ConsumerWidget {
  const SyncStatusBadge({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final syncStateAsync = ref.watch(syncStateProvider);

    return syncStateAsync.when(
      data: (syncState) {
        if (syncState.pendingCount == 0 && syncState.failedCount == 0) {
          return const SizedBox.shrink();
        }

        IconData icon;
        Color color;
        String message;

        switch (syncState.status) {
          case SyncStatus.syncing:
            icon = Icons.sync;
            color = Colors.blue;
            message = 'Syncing...';
            break;
          case SyncStatus.failed:
            icon = Icons.sync_problem;
            color = Colors.red;
            message = 'Sync failed — ${syncState.failedCount} pending';
            break;
          case SyncStatus.authRequired:
            icon = Icons.lock_clock;
            color = Colors.orange;
            message = 'Authentication required to sync';
            break;
          case SyncStatus.offline:
          case SyncStatus.idle:
          case SyncStatus.synced:
            icon = Icons.cloud_queue;
            color = Colors.amber;
            message =
                '${syncState.pendingCount} saved locally — waiting for sync';
            break;
        }

        return Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: color.withAlpha(25),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: color.withAlpha(76)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, color: color, size: 16),
              const SizedBox(width: 6),
              Text(
                message,
                style: TextStyle(
                  color: color,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        );
      },
      loading: () => const SizedBox.shrink(),
      error: (_, __) => const SizedBox.shrink(),
    );
  }
}
