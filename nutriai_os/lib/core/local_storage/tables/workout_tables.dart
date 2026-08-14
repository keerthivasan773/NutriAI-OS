import 'package:drift/drift.dart';

@DataClassName('WorkoutRow')
class WorkoutsTable extends Table {
  TextColumn get id => text()();
  TextColumn get name => text()();
  TextColumn get description => text()();
  TextColumn get difficulty => text()();
  DateTimeColumn get cachedAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('WorkoutSessionRow')
class WorkoutSessionsTable extends Table {
  TextColumn get id => text()();
  TextColumn get workoutId =>
      text()(); // Not enforcing FK to allow standalone sessions
  TextColumn get workoutName => text()();
  DateTimeColumn get date => dateTime()();
  IntColumn get duration => integer()();
  RealColumn get caloriesBurned => real()();
  TextColumn get notes => text().nullable()();
  DateTimeColumn get cachedAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('ExerciseRow')
class ExercisesTable extends Table {
  TextColumn get id => text()();
  TextColumn get sessionId => text()
      .references(WorkoutSessionsTable, #id, onDelete: KeyAction.cascade)();
  TextColumn get name => text()();
  TextColumn get muscleGroup => text()();
  TextColumn get equipment => text()();
  TextColumn get movementPattern => text()();
  TextColumn get notes => text().nullable()();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('ExerciseSetRow')
class ExerciseSetsTable extends Table {
  TextColumn get id => text()();
  TextColumn get exerciseId =>
      text().references(ExercisesTable, #id, onDelete: KeyAction.cascade)();
  IntColumn get setNumber => integer()();
  RealColumn get weight => real()();
  IntColumn get reps => integer()();
  RealColumn get rpe => real().nullable()();
  BoolColumn get isCompleted => boolean()();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('PersonalRecordRow')
class PersonalRecordsTable extends Table {
  TextColumn get id => text()();
  TextColumn get exerciseId => text()();
  TextColumn get exerciseName => text()();
  TextColumn get recordType => text()();
  RealColumn get recordValue => real()();
  TextColumn get unit => text()();
  DateTimeColumn get achievedDate => dateTime()();
  TextColumn get notes => text().nullable()();
  DateTimeColumn get cachedAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('WorkoutGoalRow')
class WorkoutGoalsTable extends Table {
  TextColumn get id => text()();
  TextColumn get title => text()();
  RealColumn get targetValue => real()();
  RealColumn get currentValue => real()();
  TextColumn get unit => text()();
  DateTimeColumn get cachedAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {id};
}
