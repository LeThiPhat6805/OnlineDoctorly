import 'package:flutter/material.dart';

// Theme Material 3 cho ứng dụng Doctorly
class AppTheme {
  // Màu chủ đạo
  static const Color primary = Color(0xFF1565C0); // xanh dương đậm
  static const Color primaryLight = Color(0xFF42A5F5); // xanh dương nhạt
  static const Color secondary = Color(0xFF00897B); // xanh lá (y tế)

  // Màu trạng thái lịch hẹn
  static const Color statusPending = Color(0xFFF9A825); // vàng
  static const Color statusConfirmed = Color(0xFF1565C0); // xanh dương
  static const Color statusCompleted = Color(0xFF2E7D32); // xanh lá
  static const Color statusCancelled = Color(0xFF757575); // xám
  static const Color statusNoShow = Color(0xFFC62828); // đỏ

  static ThemeData get light {
    final colorScheme = ColorScheme.fromSeed(
      seedColor: primary,
      brightness: Brightness.light,
    );
    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      appBarTheme: AppBarTheme(
        backgroundColor: colorScheme.primary,
        foregroundColor: colorScheme.onPrimary,
        elevation: 0,
        centerTitle: true,
      ),
      cardTheme: const CardThemeData(
        elevation: 2,
        margin: EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      ),
      inputDecorationTheme: InputDecorationTheme(
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 14,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
        ),
      ),
    );
  }

  // Trả màu chip theo trạng thái lịch hẹn
  static Color statusColor(String status) {
    switch (status) {
      case 'pending':
        return statusPending;
      case 'confirmed':
        return statusConfirmed;
      case 'completed':
        return statusCompleted;
      case 'cancelled':
        return statusCancelled;
      case 'no_show':
        return statusNoShow;
      default:
        return statusCancelled;
    }
  }
}
