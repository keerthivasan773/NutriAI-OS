import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/local_storage/database_provider.dart';
import '../../../../core/network/network_providers.dart';
import '../data/datasources/mutation_queue_data_source.dart';
import '../data/datasources/sync_engine.dart';

final mutationQueueDataSourceProvider =
    Provider<MutationQueueDataSource>((ref) {
  final db = ref.watch(appDatabaseProvider);
  return MutationQueueDataSourceImpl(db);
});

final syncEngineProvider = Provider<SyncEngine>((ref) {
  final queueDataSource = ref.watch(mutationQueueDataSourceProvider);
  final apiClient = ref.watch(apiClientProvider);
  final engine = SyncEngine(
    queueDataSource: queueDataSource,
    apiClient: apiClient,
  );
  ref.onDispose(() => engine.dispose());
  return engine;
});

final syncStateProvider = StreamProvider<SyncEngineState>((ref) {
  final engine = ref.watch(syncEngineProvider);
  return engine.stateStream;
});
