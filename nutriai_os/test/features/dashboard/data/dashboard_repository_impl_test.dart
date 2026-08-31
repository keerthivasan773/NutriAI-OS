import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/features/dashboard/data/repositories/dashboard_repository_impl.dart';
import 'package:nutriai_os/features/dashboard/data/datasources/remote_dashboard_data_source.dart';
import 'package:nutriai_os/features/dashboard/data/dtos/dashboard_dto.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';

class MockRemoteDataSource extends Mock implements RemoteDashboardDataSource {}

void main() {
  late MockRemoteDataSource mockRemoteDataSource;
  late DashboardRepositoryImpl repository;

  setUp(() {
    mockRemoteDataSource = MockRemoteDataSource();
    repository = DashboardRepositoryImpl(
      remoteDataSource: mockRemoteDataSource,
    );
  });

  group('DashboardRepositoryImpl', () {
    test('should return right(DashboardEntity) on success', () async {
      const dto = DashboardDTO(
        userName: 'Alex',
        avatarUrl: 'url',
        metrics: [],
        goals: [],
        weeklySummary: WeeklySummaryDTO(summaryText: 'Test'),
      );
      when(
        () => mockRemoteDataSource.fetchDashboard(),
      ).thenAnswer((_) async => dto);

      final result = await repository.fetchDashboard();

      expect(result.isRight, true);
      result.fold(
        (l) => fail('Should not be left'),
        (r) => expect(r.userName, 'Alex'),
      );
    });

    test('should return left(AppException) on AppException throw', () async {
      when(
        () => mockRemoteDataSource.fetchDashboard(),
      ).thenThrow(const NetworkException('No internet'));

      final result = await repository.fetchDashboard();

      expect(result.isLeft, true);
      result.fold(
        (l) {
          expect(l, isA<NetworkException>());
          expect((l as NetworkException).message, 'No internet');
        },
        (r) => fail('Should not be right'),
      );
    });

    test('should return left(ServerException) on generic exception throw', () async {
      when(
        () => mockRemoteDataSource.fetchDashboard(),
      ).thenThrow(Exception('Generic error'));

      final result = await repository.fetchDashboard();

      expect(result.isLeft, true);
      result.fold(
        (l) => expect(l, isA<ServerException>()),
        (r) => fail('Should not be right'),
      );
    });
  });
}
