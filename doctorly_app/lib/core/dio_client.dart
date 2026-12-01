import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'api_config.dart';
import '../core/constants.dart';

// Singleton Dio client với interceptor tự động gắn token và xử lý 401
class DioClient {
  static final DioClient _instance = DioClient._internal();
  factory DioClient() => _instance;

  late final Dio dio;
  final _storage = const FlutterSecureStorage();

  // Callback để điều hướng về màn đăng nhập khi token hết hạn.
  // Được gắn từ main.dart sau khi router sẵn sàng.
  void Function()? onUnauthorized;

  DioClient._internal() {
    dio = Dio(
      BaseOptions(
        baseUrl: ApiConfig.baseUrl,
        connectTimeout: Duration(seconds: ApiConfig.connectTimeout),
        receiveTimeout: Duration(seconds: ApiConfig.receiveTimeout),
        headers: {'Content-Type': 'application/json'},
      ),
    );

    // Interceptor gắn Bearer token và xử lý lỗi 401
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _storage.read(key: AppConstants.tokenKey);
          if (token != null) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          if (error.response?.statusCode == 401) {
            // Token không hợp lệ hoặc hết hạn → xóa và về đăng nhập
            await _storage.delete(key: AppConstants.tokenKey);
            onUnauthorized?.call();
          }
          handler.next(error);
        },
      ),
    );
  }
}

// Instance toàn cục
final dioClient = DioClient();
