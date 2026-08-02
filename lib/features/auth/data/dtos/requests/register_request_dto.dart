import 'package:json_annotation/json_annotation.dart';

part 'register_request_dto.g.dart';

@JsonSerializable()
class RegisterRequestDto {
  final String email;
  final String password;
  final String name;

  const RegisterRequestDto({required this.email, required this.password, required this.name});

  Map<String, dynamic> toJson() => _$RegisterRequestDtoToJson(this);
}
