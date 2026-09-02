import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/auth_providers.dart';
import '../../data/datasources/unit_preferences_storage.dart';
import '../controllers/profile_controller.dart';
import '../controllers/profile_state.dart';
import '../mappers/profile_view_model_mapper.dart';
import '../models/profile_view_model.dart';

final unitPreferencesStorageProvider = Provider<UnitPreferencesStorage>((ref) {
  final secureStorage = ref.read(flutterSecureStorageProvider);
  return UnitPreferencesStorageImpl(secureStorage);
});

final profileControllerProvider =
    StateNotifierProvider<ProfileController, ProfileState>((ref) {
  final storage = ref.read(unitPreferencesStorageProvider);
  return ProfileController(preferencesStorage: storage);
});

final profileViewModelProvider = Provider<ProfileViewModel>((ref) {
  final authState = ref.watch(authControllerProvider);
  final profileState = ref.watch(profileControllerProvider);

  final user = authState.maybeWhen(
    authenticated: (auth) => auth.user,
    orElse: () => null,
  );

  return ProfileViewModelMapper.mapToViewModel(
    user: user,
    preferences: profileState.preferences,
    isLoggingOut: profileState.isLoggingOut,
  );
});
