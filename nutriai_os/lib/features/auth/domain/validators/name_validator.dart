import 'validation_framework.dart';

class NameValidator implements Validator<String> {
  @override
  String? validate(String? value) {
    if (value == null || value.trim().isEmpty) return 'Name is required';
    if (value.length < 2) return 'Name is too short';
    return null;
  }
}
