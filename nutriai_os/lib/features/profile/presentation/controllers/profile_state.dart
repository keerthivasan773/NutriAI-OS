import 'package:equatable/equatable.dart';
import '../../domain/models/unit_preferences.dart';

class ProfileState extends Equatable {
  const ProfileState({
    this.preferences = const UnitPreferences(),
    this.isLoggingOut = false,
    this.errorMessage,
  });

  final UnitPreferences preferences;
  final bool isLoggingOut;
  final String? errorMessage;

  ProfileState copyWith({
    UnitPreferences? preferences,
    bool? isLoggingOut,
    String? Function()? errorMessage,
  }) {
    return ProfileState(
      preferences: preferences ?? this.preferences,
      isLoggingOut: isLoggingOut ?? this.isLoggingOut,
      errorMessage: errorMessage != null ? errorMessage() : this.errorMessage,
    );
  }

  @override
  List<Object?> get props => [preferences, isLoggingOut, errorMessage];
}
