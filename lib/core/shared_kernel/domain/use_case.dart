import 'either.dart';
import 'exceptions.dart';

/// Base contract for all application use cases.
/// Type [Type] is the return type of the usecase (wrapped in Either).
/// Type [Params] is the input arguments for the usecase.
abstract class UseCase<Type, Params> {
  const UseCase();
  Future<Either<AppException, Type>> call(Params params);
}

/// A placeholder for usecases that do not require parameters.
class NoParams {
  const NoParams();
}
