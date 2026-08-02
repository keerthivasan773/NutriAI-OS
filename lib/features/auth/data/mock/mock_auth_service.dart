import '../../domain/entities/auth_entity.dart';
import '../../domain/entities/session_entity.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';

class MockAuthService {
  Future<AuthEntity> login(String email, String password) async {
    await Future.delayed(const Duration(seconds: 2));
    if (email.isEmpty || password.isEmpty) {
      throw const AppException('Email and password cannot be empty.');
    }
    if (password == 'wrongpassword') {
      throw const AppException('Invalid credentials.');
    }
    return AuthEntity(id: 'usr_123', email: email, name: 'Mock User', isVerified: true, isProfileComplete: true);
  }

  Future<AuthEntity> register(String email, String password, String name) async {
    await Future.delayed(const Duration(seconds: 2));
    if (email.isEmpty || password.isEmpty || name.isEmpty) {
      throw const AppException('All fields are required.');
    }
    return AuthEntity(id: 'usr_124', email: email, name: name, isVerified: false, isProfileComplete: false);
  }

  Future<void> logout() async {
    await Future.delayed(const Duration(milliseconds: 500));
  }
}
