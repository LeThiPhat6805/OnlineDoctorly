// Hằng số toàn ứng dụng
class AppConstants {
  // Key lưu token trong SecureStorage
  static const String tokenKey = 'auth_token';

  // Trạng thái lịch hẹn
  static const Map<String, String> appointmentStatusLabel = {
    'pending': 'Chờ xác nhận',
    'confirmed': 'Đã xác nhận',
    'completed': 'Hoàn thành',
    'cancelled': 'Đã hủy',
    'no_show': 'Không đến',
  };

  // Nhãn mối quan hệ hồ sơ người thân
  static const Map<String, String> relationshipLabel = {
    'self': 'Bản thân',
    'parent': 'Bố/Mẹ',
    'child': 'Con',
    'spouse': 'Vợ/Chồng',
    'other': 'Khác',
  };

  // Nhãn giới tính
  static const Map<String, String> genderLabel = {
    'male': 'Nam',
    'female': 'Nữ',
    'other': 'Khác',
  };
}
