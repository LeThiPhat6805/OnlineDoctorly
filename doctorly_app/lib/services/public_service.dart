import '../models/specialty_model.dart';
import '../models/doctor_model.dart';
import '../core/dio_client.dart';

class PublicService {
  final _dio = dioClient.dio;

  // ─── Chuyên khoa ────────────────────────────
  Future<List<SpecialtyModel>> getSpecialties() async {
    final res = await _dio.get('/specialties');
    final items = res.data['items'] as List;
    return items.map((e) => SpecialtyModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  // ─── Danh sách bác sĩ (có lọc / phân trang) ─
  Future<Map<String, dynamic>> getDoctors({
    int? specialtyId,
    String? search,
    String? district,
    double? minFee,
    double? maxFee,
    double? minRating,
    String sort = 'rating',
    int page = 1,
    int limit = 10,
  }) async {
    final res = await _dio.get('/doctors', queryParameters: {
      if (specialtyId != null) 'specialtyId': specialtyId,
      if (search != null && search.isNotEmpty) 'search': search,
      if (district != null && district.isNotEmpty) 'district': district,
      if (minFee != null) 'minFee': minFee,
      if (maxFee != null) 'maxFee': maxFee,
      if (minRating != null) 'minRating': minRating,
      'sort': sort,
      'page': page,
      'limit': limit,
    });
    final items = (res.data['items'] as List)
        .map((e) => DoctorModel.fromJson(e as Map<String, dynamic>))
        .toList();
    return {
      'items': items,
      'total': res.data['total'] as int,
      'page': res.data['page'] as int,
    };
  }

  // ─── Chi tiết bác sĩ ─────────────────────────
  Future<DoctorModel> getDoctorDetail(int id) async {
    final res = await _dio.get('/doctors/$id');
    return DoctorModel.fromJson(res.data['item'] as Map<String, dynamic>);
  }

  // ─── Ngày có lịch trống ───────────────────────
  Future<List<String>> getDoctorWorkDates(int id, {String? from, String? to}) async {
    final res = await _dio.get('/doctors/$id/work-dates', queryParameters: {
      if (from != null) 'from': from,
      if (to != null) 'to': to,
    });
    return List<String>.from(res.data['dates'] as List);
  }

  // ─── So sánh bác sĩ ─────────────────────────
  Future<List<DoctorModel>> compareDoctors(List<int> ids) async {
    final res = await _dio.get('/doctors/compare', queryParameters: {
      'ids': ids.join(','),
    });
    final items = res.data['items'] as List;
    return items.map((e) => DoctorModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  // ─── Đánh giá bác sĩ ────────────────────────
  Future<Map<String, dynamic>> getDoctorReviews(int doctorId, {int page = 1}) async {
    final res = await _dio.get('/doctors/$doctorId/reviews', queryParameters: {'page': page});
    return {
      'items': res.data['items'] as List,
      'total': res.data['total'] as int,
    };
  }
}
