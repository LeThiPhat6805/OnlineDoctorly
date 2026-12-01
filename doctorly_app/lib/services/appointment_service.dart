import '../models/appointment_model.dart';
import '../models/patient_profile_model.dart';
import '../core/dio_client.dart';

class AppointmentService {
  final _dio = dioClient.dio;

  // ─── Khung giờ trống ────────────────────────
  Future<Map<String, dynamic>> getSlots(int doctorId, String date) async {
    final res = await _dio.get('/appointments/slots', queryParameters: {
      'doctorId': doctorId,
      'date': date,
    });
    return res.data as Map<String, dynamic>;
  }

  // ─── Giữ chỗ 5 phút ─────────────────────────
  Future<Map<String, dynamic>> holdSlot({
    required int doctorId,
    required String date,
    required String startTime,
  }) async {
    final res = await _dio.post('/appointments/holds', data: {
      'doctorId': doctorId,
      'date': date,
      'startTime': startTime,
    });
    return res.data as Map<String, dynamic>;
  }

  // ─── Đặt lịch hẹn ───────────────────────────
  Future<AppointmentModel> createAppointment({
    required int doctorId,
    required String date,
    required String startTime,
    String? reason,
    int? profileId,
    int? holdId,
  }) async {
    final res = await _dio.post('/appointments', data: {
      'doctorId': doctorId,
      'date': date,
      'startTime': startTime,
      if (reason != null && reason.isNotEmpty) 'reason': reason,
      if (profileId != null) 'profileId': profileId,
      if (holdId != null) 'holdId': holdId,
    });
    return AppointmentModel.fromJson(res.data['item'] as Map<String, dynamic>);
  }

  // ─── Danh sách lịch của tôi ─────────────────
  Future<Map<String, dynamic>> getMyAppointments({
    String? status,
    String? from,
    String? to,
    int page = 1,
  }) async {
    final res = await _dio.get('/appointments/mine', queryParameters: {
      if (status != null) 'status': status,
      if (from != null) 'from': from,
      if (to != null) 'to': to,
      'page': page,
    });
    final items = (res.data['items'] as List)
        .map((e) => AppointmentModel.fromJson(e as Map<String, dynamic>))
        .toList();
    return {'items': items, 'total': res.data['total'] as int};
  }

  // ─── Hủy lịch ───────────────────────────────
  Future<void> cancelAppointment(int id, {String? reason}) async {
    await _dio.patch('/appointments/$id/cancel', data: {
      if (reason != null && reason.isNotEmpty) 'reason': reason,
    });
  }

  // ─── Đổi lịch ───────────────────────────────
  Future<AppointmentModel> rescheduleAppointment(
      int id, String date, String startTime) async {
    final res = await _dio.patch('/appointments/$id/reschedule', data: {
      'date': date,
      'startTime': startTime,
    });
    return AppointmentModel.fromJson(res.data['item'] as Map<String, dynamic>);
  }

  // ─── Đánh giá ───────────────────────────────
  Future<void> submitReview(int appointmentId, int rating, {String? comment}) async {
    await _dio.post('/appointments/$appointmentId/review', data: {
      'rating': rating,
      if (comment != null && comment.isNotEmpty) 'comment': comment,
    });
  }
}

// ─── Service hồ sơ người thân ────────────────
class ProfileService {
  final _dio = dioClient.dio;

  Future<List<PatientProfileModel>> getProfiles() async {
    final res = await _dio.get('/profiles');
    final items = res.data['items'] as List;
    return items
        .map((e) => PatientProfileModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<PatientProfileModel> createProfile(Map<String, dynamic> data) async {
    final res = await _dio.post('/profiles', data: data);
    return PatientProfileModel.fromJson(res.data['item'] as Map<String, dynamic>);
  }

  Future<PatientProfileModel> updateProfile(int id, Map<String, dynamic> data) async {
    final res = await _dio.put('/profiles/$id', data: data);
    return PatientProfileModel.fromJson(res.data['item'] as Map<String, dynamic>);
  }

  Future<void> deleteProfile(int id) async {
    await _dio.delete('/profiles/$id');
  }
}
