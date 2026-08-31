import 'package:json_annotation/json_annotation.dart';

part 'auth_response_dto.g.dart';

@JsonSerializable()
class AuthResponseDto {
  const AuthResponseDto({
    required this.accessToken,
    this.refreshToken,
    this.expiresIn = 86400,
    required this.userId,
    required this.email,
    this.name,
  });

  factory AuthResponseDto.fromJson(Map<String, dynamic> json) {
    final Map<String, dynamic> dataMap =
        json.containsKey('data') && json['data'] is Map<String, dynamic>
            ? json['data'] as Map<String, dynamic>
            : json;

    final Map<String, dynamic>? userMap =
        dataMap.containsKey('user') && dataMap['user'] is Map<String, dynamic>
            ? dataMap['user'] as Map<String, dynamic>
            : null;

    final String accessToken =
        dataMap['accessToken'] as String? ?? dataMap['token'] as String? ?? '';

    final String? refreshToken = dataMap['refreshToken'] as String?;

    final int expiresIn = (dataMap['expiresIn'] as num?)?.toInt() ?? 86400;

    final String userId = dataMap['userId'] as String? ??
        userMap?['id'] as String? ??
        dataMap['id'] as String? ??
        '';

    final String email = dataMap['email'] as String? ??
        userMap?['email'] as String? ??
        '';

    final String? name =
        dataMap['name'] as String? ?? userMap?['name'] as String?;

    return AuthResponseDto(
      accessToken: accessToken,
      refreshToken: refreshToken,
      expiresIn: expiresIn,
      userId: userId,
      email: email,
      name: name,
    );
  }

  final String accessToken;
  final String? refreshToken;
  final int expiresIn;
  final String userId;
  final String email;
  final String? name;

  Map<String, dynamic> toJson() => _$AuthResponseDtoToJson(this);
}
