import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

// Format tiền tệ VNĐ từ DECIMAL string của backend
String formatCurrency(dynamic value) {
  final num = double.tryParse(value?.toString() ?? '0') ?? 0;
  return NumberFormat('#,###', 'vi_VN').format(num) + 'đ';
}

// Format ngày YYYY-MM-DD → DD/MM/YYYY
String formatDate(String? date) {
  if (date == null) return '';
  try {
    final d = DateTime.parse(date);
    return DateFormat('dd/MM/yyyy').format(d);
  } catch (_) {
    return date;
  }
}

// Format giờ HH:mm:ss → HH:mm
String formatTime(String? time) {
  if (time == null) return '';
  return time.substring(0, 5);
}

// Thứ tiếng Việt
String formatWeekday(DateTime date) {
  const days = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];
  return days[date.weekday];
}

// Format DateTime UTC sang local
String formatDateTime(DateTime utc) {
  final local = utc.toLocal();
  return DateFormat('HH:mm dd/MM/yyyy').format(local);
}
