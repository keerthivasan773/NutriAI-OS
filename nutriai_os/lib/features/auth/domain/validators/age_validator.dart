import 'validation_framework.dart';

class AgeValidator implements Validator<int> {
  @override
  String? validate(int? value) {
    if (value == null) return 'Age is required';
    if (value < 13 || value > 120) return 'Please enter a valid age';
    return null;
  }
}
