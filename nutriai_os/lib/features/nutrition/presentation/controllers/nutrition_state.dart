import 'package:freezed_annotation/freezed_annotation.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../models/daily_nutrition_view_model.dart';

part 'nutrition_state.freezed.dart';

@freezed
class NutritionState with _$NutritionState {
  const factory NutritionState.initial() = _Initial;
  const factory NutritionState.loading() = _Loading;
  const factory NutritionState.loaded(DailyNutritionViewModel data) = _Loaded;
  const factory NutritionState.refreshing(DailyNutritionViewModel data) =
      _Refreshing;
  const factory NutritionState.empty() = _Empty;
  const factory NutritionState.error(AppException exception) = _Error;
}
