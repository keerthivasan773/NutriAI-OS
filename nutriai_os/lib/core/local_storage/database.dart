import 'package:drift/drift.dart';
import 'connection/connection.dart' as impl;
import 'tables/nutrition_tables.dart';
import 'tables/workout_tables.dart';
import 'tables/mutation_queue_tables.dart';

part 'database.g.dart';

@DriftDatabase(
  tables: [
    DailyNutritionTable,
    MealsTable,
    FoodsTable,
    WaterLogsTable,
    WorkoutsTable,
    WorkoutSessionsTable,
    ExercisesTable,
    ExerciseSetsTable,
    PersonalRecordsTable,
    WorkoutGoalsTable,
    MutationQueueTable,
  ],
)
class AppDatabase extends _$AppDatabase {
  AppDatabase() : super(impl.openConnection());
  AppDatabase.forTesting(super.e);

  @override
  int get schemaVersion => 2;

  @override
  MigrationStrategy get migration {
    return MigrationStrategy(
      onCreate: (Migrator m) async {
        await m.createAll();
      },
      onUpgrade: (Migrator m, int from, int to) async {
        if (from < 2) {
          await m.createTable(mutationQueueTable);
        }
      },
      beforeOpen: (details) async {
        await customStatement('PRAGMA foreign_keys = ON');
      },
    );
  }
}
