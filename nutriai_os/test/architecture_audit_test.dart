import 'dart:io';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('Architecture Audit', () {
    final libDir = Directory('lib');
    final allFiles = libDir
        .listSync(recursive: true)
        .whereType<File>()
        .where((f) => f.path.endsWith('.dart'))
        .toList();

    test('No Dio imports outside networking/data boundaries', () {
      for (final file in allFiles) {
        final content = file.readAsStringSync();
        if (content.contains('package:dio/dio.dart')) {
          final path = file.path.replaceAll('\\', '/');
          // Allow in core/network or data/datasources
          final isAllowed = path.contains('core/network/') ||
              path.contains('data/datasources/') ||
              path.contains('data/repositories/') ||
              path.contains('core/shared_kernel/data/') ||
              path.contains('core/shared_kernel/network/');
          expect(
            isAllowed,
            isTrue,
            reason: 'Dio import found outside allowed boundaries in $path',
          );
        }
      }
    });

    test('No Drift imports in Domain', () {
      final domainFiles = allFiles
          .where((f) => f.path.replaceAll('\\', '/').contains('/domain/'));
      for (final file in domainFiles) {
        final content = file.readAsStringSync();
        expect(
          content.contains('package:drift/'),
          isFalse,
          reason: 'Drift import found in Domain: ${file.path}',
        );
      }
    });

    test('No Drift imports in Presentation', () {
      final presentationFiles = allFiles.where(
        (f) => f.path.replaceAll('\\', '/').contains('/presentation/'),
      );
      for (final file in presentationFiles) {
        final content = file.readAsStringSync();
        expect(
          content.contains('package:drift/'),
          isFalse,
          reason: 'Drift import found in Presentation: ${file.path}',
        );
      }
    });

    test('No DTOs in Presentation', () {
      final presentationFiles = allFiles.where(
        (f) => f.path.replaceAll('\\', '/').contains('/presentation/'),
      );
      for (final file in presentationFiles) {
        final content = file.readAsStringSync();
        expect(
          content.contains('DTO'),
          isFalse,
          reason: 'DTO found in Presentation: ${file.path}',
        );
      }
    });

    test('No Domain entities leaking directly into UI Widgets', () {
      // This is a heuristic. UI widgets should ideally use ViewModels, not Entities.
      final uiFiles = allFiles.where(
        (f) =>
            f.path.replaceAll('\\', '/').contains('/presentation/') &&
            f.path.endsWith('_screen.dart'),
      );
      for (final file in uiFiles) {
        final content = file.readAsStringSync();
        expect(
          content.contains('Entity'),
          isFalse,
          reason: 'Domain Entity found directly in UI: ${file.path}',
        );
      }
    });

    test('No hardcoded secrets or API tokens in logs', () {
      for (final file in allFiles) {
        final content = file.readAsStringSync();
        final hasTokenKeyword = content.contains('Bearer') &&
            content.contains('token = "') &&
            !content.contains('flutter_secure_storage');
        expect(
          hasTokenKeyword,
          isFalse,
          reason: 'Hardcoded token or secret detected in: ${file.path}',
        );
      }
    });
  });
}
