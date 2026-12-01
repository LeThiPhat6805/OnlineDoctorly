// Cấu hình API duy nhất. Dùng --dart-define=API_BASE_URL=... cho thiết bị thật.
class ApiConfig {
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000/api',
  );

  // Timeout (giây)
  static const int connectTimeout = 10;
  static const int receiveTimeout = 15;
}
