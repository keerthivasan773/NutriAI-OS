import 'validation_framework.dart';

class RequiredValidator implements Validator<String> {
  @override
  String? validate(String? value) {
    if (value == null || value.trim().isEmpty) return 'This field is required';
    return null;
  }
}
