import 'either.dart';
import 'exceptions.dart';

/// Base contract for all application use cases.
/// Type [T] is the return type of the usecase (wrapped in Either).
/// Type [Params] is the input arguments for the usecase.
abstract class UseCase<T, Params> {
  const UseCase();
  Future<Either<AppException, T>> call(Params params);
}

/// A placeholder for usecases that do not require parameters.
class NoParams {
  const NoParams();
}
