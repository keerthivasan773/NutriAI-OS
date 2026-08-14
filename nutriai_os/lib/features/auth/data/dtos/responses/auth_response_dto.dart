import 'package:json_annotation/json_annotation.dart';

part 'auth_response_dto.g.dart';

@JsonSerializable()
class AuthResponseDto {
  const AuthResponseDto({
    required this.accessToken,
    this.refreshToken,
    required this.expiresIn,
    required this.userId,
    required this.email,
    this.name,
  });

  factory AuthResponseDto.fromJson(Map<String, dynamic> json) =>
      _$AuthResponseDtoFromJson(json);
  final String accessToken;
  final String? refreshToken;
  final int expiresIn;
  final String userId;
  final String email;
  final String? name;
}
