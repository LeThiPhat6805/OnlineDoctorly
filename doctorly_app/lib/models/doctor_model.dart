import 'specialty_model.dart';

// Slot trống gần nhất
class NextSlot {
  final String date;
  final String startTime;

  const NextSlot({required this.date, required this.startTime});

  factory NextSlot.fromJson(Map<String, dynamic> json) => NextSlot(
    date: json['date'] as String,
    startTime: json['startTime'] as String,
  );
}

// Model Bác sĩ (dùng cho danh sách và chi tiết)
class DoctorModel {
  final int id;
  final String? degree;
  final int experienceYears;
  final String? bio;
  // consultationFee từ backend là DECIMAL → String
  final String consultationFee;
  final String? clinicAddress;
  final String ratingAvg;
  final int ratingCount;
  final Map<String, dynamic>? user; // {fullName, avatarUrl}
  final SpecialtyModel? specialty;
  final NextSlot? nextAvailableSlot;

  const DoctorModel({
    required this.id,
    this.degree,
    required this.experienceYears,
    this.bio,
    required this.consultationFee,
    this.clinicAddress,
    required this.ratingAvg,
    required this.ratingCount,
    this.user,
    this.specialty,
    this.nextAvailableSlot,
  });

  String get fullName => (user?['fullName'] as String?) ?? '';
  String? get avatarUrl => user?['avatarUrl'] as String?;

  // Parse fee sang double để format tiền tệ
  double get feeDouble => double.tryParse(consultationFee) ?? 0;
  double get ratingDouble => double.tryParse(ratingAvg) ?? 0;

  factory DoctorModel.fromJson(Map<String, dynamic> json) => DoctorModel(
    id: json['id'] as int,
    degree: json['degree'] as String?,
    experienceYears: (json['experienceYears'] as num?)?.toInt() ?? 0,
    bio: json['bio'] as String?,
    // Backend trả DECIMAL dưới dạng String hoặc số
    consultationFee: json['consultationFee']?.toString() ?? '0',
    clinicAddress: json['clinicAddress'] as String?,
    ratingAvg: json['ratingAvg']?.toString() ?? '0',
    ratingCount: (json['ratingCount'] as num?)?.toInt() ?? 0,
    user: json['user'] as Map<String, dynamic>?,
    specialty: json['specialty'] != null
        ? SpecialtyModel.fromJson(json['specialty'] as Map<String, dynamic>)
        : null,
    nextAvailableSlot: json['nextAvailableSlot'] != null
        ? NextSlot.fromJson(json['nextAvailableSlot'] as Map<String, dynamic>)
        : null,
  );
}
