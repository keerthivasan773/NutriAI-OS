import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/design_system/widgets/primary_scaffold.dart';
import '../../../../core/design_system/widgets/section_title.dart';
import '../../../../core/design_system/widgets/app_outlined_button.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../../../../core/design_system/tokens/app_colors.dart';
import '../../../../core/design_system/tokens/app_typography.dart';
import '../../../auth/presentation/providers/auth_providers.dart';
import '../constants/profile_strings.dart';
import '../providers/profile_providers.dart';
import '../components/profile_header.dart';
import '../components/account_info_card.dart';
import '../components/preferences_card.dart';
import '../components/app_info_card.dart';
import '../components/logout_confirmation_dialog.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vm = ref.watch(profileViewModelProvider);
    final controller = ref.read(profileControllerProvider.notifier);

    return PrimaryScaffold(
      body: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.lg,
          vertical: AppSpacing.md,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              ProfileStrings.pageTitle,
              style: AppTypography.h2.copyWith(
                color: AppColors.textPrimary,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: AppSpacing.lg),
            ProfileHeader(
              displayName: vm.displayName,
              email: vm.email,
              initials: vm.initials,
            ),
            const SizedBox(height: AppSpacing.xl),
            const SectionTitle(title: ProfileStrings.accountDetailsSection),
            const SizedBox(height: AppSpacing.sm),
            AccountInfoCard(
              maskedUserId: vm.maskedUserId,
              accountStatus: vm.accountStatus,
              isEmailVerified: vm.isEmailVerified,
            ),
            const SizedBox(height: AppSpacing.xl),
            const SectionTitle(title: ProfileStrings.unitPreferencesSection),
            const SizedBox(height: AppSpacing.sm),
            PreferencesCard(
              selectedWeightUnit: vm.weightUnit,
              selectedEnergyUnit: vm.energyUnit,
              onWeightUnitChanged: controller.setWeightUnit,
              onEnergyUnitChanged: controller.setEnergyUnit,
            ),
            const SizedBox(height: AppSpacing.xl),
            const SectionTitle(title: ProfileStrings.appInformationSection),
            const SizedBox(height: AppSpacing.sm),
            AppInfoCard(
              appVersion: vm.appVersion,
              buildNumber: vm.buildNumber,
              environment: vm.environment,
            ),
            const SizedBox(height: AppSpacing.xxl),
            AppOutlinedButton(
              text: ProfileStrings.logoutButtonText,
              iconWidget: const Icon(
                Icons.logout_rounded,
                color: AppColors.error,
              ),
              onPressed: vm.isLoggingOut
                  ? null
                  : () {
                      LogoutConfirmationDialog.show(
                        context,
                        onConfirm: () {
                          controller.executeLogout(() async {
                            await ref
                                .read(authControllerProvider.notifier)
                                .logout();
                          });
                        },
                      );
                    },
            ),
            const SizedBox(height: AppSpacing.xxl),
          ],
        ),
      ),
    );
  }
}

