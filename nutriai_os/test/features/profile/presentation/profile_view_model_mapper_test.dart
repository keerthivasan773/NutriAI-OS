import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/core/shared_kernel/domain/unique_id.dart';
import 'package:nutriai_os/features/auth/domain/entities/user_entity.dart';
import 'package:nutriai_os/features/profile/domain/models/unit_preferences.dart';
import 'package:nutriai_os/features/profile/presentation/mappers/profile_view_model_mapper.dart';

void main() {
  group('ProfileViewModelMapper Tests', () {
    group('extractInitials', () {
      test('extracts two initials from first and last name', () {
        expect(ProfileViewModelMapper.extractInitials('John Doe'), 'JD');
      });

      test('extracts single initial from single-word name', () {
        expect(ProfileViewModelMapper.extractInitials('John'), 'J');
      });

      test('extracts first two initials from three-word name', () {
        expect(ProfileViewModelMapper.extractInitials('Alice Bob Charlie'), 'AB');
      });

      test('handles leading, trailing, and internal whitespace', () {
        expect(ProfileViewModelMapper.extractInitials('  Jane   Smith  '), 'JS');
      });

      test('returns fallback ? for null, empty, or whitespace-only name', () {
        expect(ProfileViewModelMapper.extractInitials(null), '?');
        expect(ProfileViewModelMapper.extractInitials(''), '?');
        expect(ProfileViewModelMapper.extractInitials('   '), '?');
      });
    });

    group('maskUserId', () {
      test('masks user ID safely showing start and end characters', () {
        expect(ProfileViewModelMapper.maskUserId('usr_12345678'), 'usr_...5678');
      });

      test('returns full ID if 8 characters or shorter', () {
        expect(ProfileViewModelMapper.maskUserId('12345678'), '12345678');
        expect(ProfileViewModelMapper.maskUserId('1234'), '1234');
      });

      test('returns fallback dash for null or empty ID', () {
        expect(ProfileViewModelMapper.maskUserId(null), '—');
        expect(ProfileViewModelMapper.maskUserId(''), '—');
      });
    });

    group('mapToViewModel', () {
      test('maps authenticated UserEntity and preferences correctly', () {
        final user = UserEntity(
          id: UniqueId.fromUniqueString('usr_9988776655'),
          email: 'test@nutriai.com',
          displayName: 'Test User',
          isEmailVerified: true,
          isProfileCompleted: true,
        );

        final vm = ProfileViewModelMapper.mapToViewModel(
          user: user,
          preferences: const UnitPreferences(
            weightUnit: WeightUnit.lbs,
            energyUnit: EnergyUnit.kJ,
          ),
          isLoggingOut: false,
        );

        expect(vm.displayName, 'Test User');
        expect(vm.email, 'test@nutriai.com');
        expect(vm.initials, 'TU');
        expect(vm.maskedUserId, 'usr_...6655');
        expect(vm.isEmailVerified, isTrue);
        expect(vm.weightUnit, WeightUnit.lbs);
        expect(vm.energyUnit, EnergyUnit.kJ);
        expect(vm.isAuthenticated, isTrue);
        expect(vm.isLoggingOut, isFalse);
      });

      test('maps unauthenticated state safely with fallback values', () {
        final vm = ProfileViewModelMapper.mapToViewModel(
          user: null,
          preferences: const UnitPreferences(),
          isLoggingOut: false,
        );

        expect(vm.displayName, 'Guest User');
        expect(vm.email, 'Not logged in');
        expect(vm.initials, 'GU');
        expect(vm.maskedUserId, '—');
        expect(vm.isEmailVerified, isFalse);
        expect(vm.weightUnit, WeightUnit.kg);
        expect(vm.energyUnit, EnergyUnit.kcal);
        expect(vm.isAuthenticated, isFalse);
      });
    });
  });
}
