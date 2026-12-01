// Model Hồ sơ người thân
class PatientProfileModel {
  final int id;
  final String fullName;
  final String relationship;
  final String? gender;
  final String? dateOfBirth;
  final String? phone;
  final bool isDefault;

  const PatientProfileModel({
    required this.id,
    required this.fullName,
    required this.relationship,
    this.gender,
    this.dateOfBirth,
    this.phone,
    required this.isDefault,
  });

  factory PatientProfileModel.fromJson(Map<String, dynamic> json) =>
      PatientProfileModel(
        id: json['id'] as int,
        fullName: json['fullName'] as String,
        relationship: json['relationship'] as String,
        gender: json['gender'] as String?,
        dateOfBirth: json['dateOfBirth'] as String?,
        phone: json['phone'] as String?,
        isDefault: json['isDefault'] as bool,
      );
}
