import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../core/dio_client.dart';
import '../core/constants.dart';
import '../models/user_model.dart';

// Tiện ích parse lỗi từ DioException
String parseDioError(DioException e) {
  final data = e.response?.data;
  if (data is Map && data['message'] is String) {
    return data['message'] as String;
  }
  return e.response == null
      ? 'Không thể kết nối đến máy chủ'
      : 'Đã xảy ra lỗi, vui lòng thử lại';
}

// Lỗi 422 theo field
Map<String, String> parse422Errors(DioException e) {
  final data = e.response?.data;
  if (data is Map && data['errors'] is List) {
    final result = <String, String>{};
    for (final err in data['errors'] as List) {
      if (err is Map) {
        result[err['field'] as String] = err['message'] as String;
      }
    }
    return result;
  }
  return {};
}

class AuthService {
  final _dio = dioClient.dio;
  final _storage = const FlutterSecureStorage();

  // Đăng ký
  Future<Map<String, dynamic>> register({
    required String fullName,
    required String email,
    required String password,
    String? phone,
  }) async {
    final res = await _dio.post(
      '/auth/register',
      data: {
        'fullName': fullName,
        'email': email,
        'password': password,
        if (phone != null && phone.isNotEmpty) 'phone': phone,
      },
    );
    final token = res.data['token'] as String;
    await _storage.write(key: AppConstants.tokenKey, value: token);
    return res.data as Map<String, dynamic>;
  }

  // Đăng nhập
  Future<UserModel> login({
    required String email,
    required String password,
  }) async {
    final res = await _dio.post(
      '/auth/login',
      data: {'email': email, 'password': password},
    );
    final token = res.data['token'] as String;
    await _storage.write(key: AppConstants.tokenKey, value: token);
    return UserModel.fromJson(res.data['user'] as Map<String, dynamic>);
  }

  // Lấy thông tin hiện tại
  Future<UserModel> me() async {
    final res = await _dio.get('/auth/me');
    return UserModel.fromJson(res.data['user'] as Map<String, dynamic>);
  }

  // Đăng xuất (xóa token local)
  Future<void> logout() async {
    await _storage.delete(key: AppConstants.tokenKey);
  }

  // Kiểm tra token tồn tại (cho SplashScreen)
  Future<bool> hasToken() async {
    final token = await _storage.read(key: AppConstants.tokenKey);
    return token != null && token.isNotEmpty;
  }

  // Cập nhật hồ sơ
  Future<UserModel> updateProfile(Map<String, dynamic> data) async {
    final res = await _dio.put('/auth/profile', data: data);
    return UserModel.fromJson(res.data['user'] as Map<String, dynamic>);
  }

  // Đổi mật khẩu
  Future<void> changePassword({
    required String oldPassword,
    required String newPassword,
  }) async {
    await _dio.patch(
      '/auth/password',
      data: {'oldPassword': oldPassword, 'newPassword': newPassword},
    );
  }

  // Quên mật khẩu — gửi OTP
  Future<void> forgotPassword(String email) async {
    await _dio.post('/auth/forgot-password', data: {'email': email});
  }

  // Đặt lại mật khẩu
  Future<void> resetPassword({
    required String email,
    required String otp,
    required String newPassword,
  }) async {
    await _dio.post(
      '/auth/reset-password',
      data: {'email': email, 'otp': otp, 'newPassword': newPassword},
    );
  }
}
