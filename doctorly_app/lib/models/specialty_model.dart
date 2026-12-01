// Model Chuyên khoa
class SpecialtyModel {
  final int id;
  final String name;
  final String? description;
  final String? iconUrl;

  const SpecialtyModel({
    required this.id,
    required this.name,
    this.description,
    this.iconUrl,
  });

  factory SpecialtyModel.fromJson(Map<String, dynamic> json) => SpecialtyModel(
    id: json['id'] as int,
    name: json['name'] as String,
    description: json['description'] as String?,
    iconUrl: json['iconUrl'] as String?,
  );
}
