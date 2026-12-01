import '../models/notification_model.dart';
import '../core/dio_client.dart';

class NotificationService {
  final _dio = dioClient.dio;

  Future<Map<String, dynamic>> getNotifications({int page = 1}) async {
    final res = await _dio.get('/notifications', queryParameters: {'page': page});
    final items = (res.data['items'] as List)
        .map((e) => NotificationModel.fromJson(e as Map<String, dynamic>))
        .toList();
    return {'items': items, 'total': res.data['total'] as int};
  }

  Future<int> getUnreadCount() async {
    final res = await _dio.get('/notifications/unread-count');
    return res.data['count'] as int;
  }

  Future<void> markRead(int id) async {
    await _dio.patch('/notifications/$id/read');
  }

  Future<void> markAllRead() async {
    await _dio.patch('/notifications/read-all');
  }
}
