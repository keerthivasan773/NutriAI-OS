import 'package:drift/drift.dart';

@DataClassName('DailyNutritionRow')
class DailyNutritionTable extends Table {
  TextColumn get date => text()(); // Store as ISO-8601 YYYY-MM-DD
  RealColumn get calories => real()();
  RealColumn get protein => real()();
  RealColumn get carbs => real()();
  RealColumn get fat => real()();

  // Goals embedded as part of daily nutrition
  RealColumn get goalCalories => real()();
  RealColumn get goalProtein => real()();
  RealColumn get goalCarbs => real()();
  RealColumn get goalFat => real()();
  RealColumn get goalFiber => real()();
  RealColumn get goalWater => real()();

  DateTimeColumn get cachedAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {date};
}

@DataClassName('MealRow')
class MealsTable extends Table {
  TextColumn get id => text()();
  TextColumn get date => text()(); // Reference to DailyNutritionTable date
  TextColumn get mealType => text()();
  DateTimeColumn get timestamp => dateTime()();
  TextColumn get notes => text().nullable()();
  DateTimeColumn get cachedAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('FoodRow')
class FoodsTable extends Table {
  TextColumn get id => text()();
  TextColumn get mealId =>
      text().references(MealsTable, #id, onDelete: KeyAction.cascade)();
  TextColumn get name => text()();
  TextColumn get barcode => text().nullable()();
  TextColumn get brand => text().nullable()();
  RealColumn get calories => real()();
  RealColumn get protein => real()();
  RealColumn get carbohydrates => real()();
  RealColumn get fat => real()();
  RealColumn get servingSize => real()();
  TextColumn get servingUnit => text()();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('WaterLogRow')
class WaterLogsTable extends Table {
  TextColumn get id => text()();
  TextColumn get date => text()(); // Reference to DailyNutritionTable date
  RealColumn get amount => real()();
  TextColumn get unit => text()();
  DateTimeColumn get timestamp => dateTime()();

  @override
  Set<Column> get primaryKey => {id};
}
