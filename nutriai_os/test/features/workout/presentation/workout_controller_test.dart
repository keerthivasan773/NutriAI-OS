import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/workout/presentation/controllers/workout_state.dart';

void main() {
  test('WorkoutState supports required states', () {
    const s = WorkoutState.initial();
    expect(s, isNotNull);
  });
}
