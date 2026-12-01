// Model Lịch hẹn
import 'doctor_model.dart';

class AppointmentModel {
  final int id;
  final String code;
  final int patientId;
  final String appointmentDate; // YYYY-MM-DD
  final String startTime; // HH:mm:ss
  final String endTime;
  final String status;
  final String? reason;
  final String? doctorNote; // chỉ hiện khi completed
  final String? cancelReason;
  final String fee; // DECIMAL → String
  final DoctorModel? doctor;
  final Map<String, dynamic>? profile;
  final DateTime createdAt; // UTC, dùng .toLocal()

  const AppointmentModel({
    required this.id,
    required this.code,
    required this.patientId,
    required this.appointmentDate,
    required this.startTime,
    required this.endTime,
    required this.status,
    this.reason,
    this.doctorNote,
    this.cancelReason,
    required this.fee,
    this.doctor,
    this.profile,
    required this.createdAt,
  });

  // Ghép ngày + giờ để biết lịch sắp tới hay đã qua
  DateTime get appointmentDateTime {
    final timeStr = startTime.substring(0, 5); // HH:mm
    return DateTime.parse('$appointmentDate $timeStr:00');
  }

  bool get isUpcoming =>
      appointmentDateTime.isAfter(DateTime.now()) &&
      (status == 'pending' || status == 'confirmed');

  double get feeDouble => double.tryParse(fee) ?? 0;

  Map<String, dynamic> toJson() => {
        'id': id,
        'code': code,
        'patientId': patientId,
        'appointmentDate': appointmentDate,
        'startTime': startTime,
        'endTime': endTime,
        'status': status,
        'reason': reason,
        'doctorNote': doctorNote,
        'cancelReason': cancelReason,
        'fee': fee,
        'doctor': null, // không serialize lại doctor
        'profile': profile,
        'createdAt': createdAt.toIso8601String(),
      };

  factory AppointmentModel.fromJson(Map<String, dynamic> json) =>
      AppointmentModel(
        id: json['id'] as int,
        code: json['code'] as String,
        patientId: (json['patientId'] as num).toInt(),
        appointmentDate: json['appointmentDate'] as String,
        startTime: json['startTime'] as String,
        endTime: json['endTime'] as String,
        status: json['status'] as String,
        reason: json['reason'] as String?,
        doctorNote: json['doctorNote'] as String?,
        cancelReason: json['cancelReason'] as String?,
        fee: json['fee']?.toString() ?? '0',
        doctor: json['doctor'] != null
            ? DoctorModel.fromJson(json['doctor'] as Map<String, dynamic>)
            : null,
        profile: json['profile'] as Map<String, dynamic>?,
        createdAt: DateTime.parse(json['createdAt'] as String),
      );
}
