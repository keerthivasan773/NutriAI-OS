/// Core validation framework interface.
abstract class Validator<T> {
  String? validate(T? value);
}
