import 'package:equatable/equatable.dart';
import '../../domain/models/unit_preferences.dart';

class ProfileViewModel extends Equatable {
  const ProfileViewModel({
    required this.displayName,
    required this.email,
    required this.initials,
    required this.maskedUserId,
    required this.accountStatus,
    required this.isEmailVerified,
    required this.weightUnit,
    required this.energyUnit,
    required this.appVersion,
    required this.buildNumber,
    required this.environment,
    required this.isLoggingOut,
    required this.isAuthenticated,
  });

  final String displayName;
  final String email;
  final String initials;
  final String maskedUserId;
  final String accountStatus;
  final bool isEmailVerified;
  final WeightUnit weightUnit;
  final EnergyUnit energyUnit;
  final String appVersion;
  final String buildNumber;
  final String environment;
  final bool isLoggingOut;
  final bool isAuthenticated;

  @override
  List<Object?> get props => [
        displayName,
        email,
        initials,
        maskedUserId,
        accountStatus,
        isEmailVerified,
        weightUnit,
        energyUnit,
        appVersion,
        buildNumber,
        environment,
        isLoggingOut,
        isAuthenticated,
      ];
}
