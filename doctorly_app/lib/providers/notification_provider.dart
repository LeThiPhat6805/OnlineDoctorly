import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/notification_model.dart';
import '../services/notification_service.dart';

// ─── State ────────────────────────────────────
class NotificationState {
  final List<NotificationModel> items;
  final int total;
  final int page;
  final bool isLoading;
  final bool isLoadingMore;
  final String? error;

  const NotificationState({
    this.items = const [],
    this.total = 0,
    this.page = 1,
    this.isLoading = false,
    this.isLoadingMore = false,
    this.error,
  });

  bool get hasMore => items.length < total;

  NotificationState copyWith({
    List<NotificationModel>? items,
    int? total,
    int? page,
    bool? isLoading,
    bool? isLoadingMore,
    String? error,
    bool clearError = false,
  }) =>
      NotificationState(
        items: items ?? this.items,
        total: total ?? this.total,
        page: page ?? this.page,
        isLoading: isLoading ?? this.isLoading,
        isLoadingMore: isLoadingMore ?? this.isLoadingMore,
        error: clearError ? null : (error ?? this.error),
      );
}

// ─── Notifier ─────────────────────────────────
class NotificationNotifier extends StateNotifier<NotificationState> {
  final NotificationService _service;

  NotificationNotifier(this._service) : super(const NotificationState());

  // Tải trang đầu (refresh)
  Future<void> load({bool reset = true}) async {
    if (reset) {
      state = state.copyWith(isLoading: true, clearError: true, page: 1, items: []);
    } else {
      if (state.isLoadingMore || !state.hasMore) return;
      state = state.copyWith(isLoadingMore: true);
    }

    try {
      final nextPage = reset ? 1 : state.page + 1;
      final result = await _service.getNotifications(page: nextPage);
      final newItems = result['items'] as List<NotificationModel>;
      state = state.copyWith(
        items: reset ? newItems : [...state.items, ...newItems],
        total: result['total'] as int,
        page: nextPage,
        isLoading: false,
        isLoadingMore: false,
        clearError: true,
      );
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        isLoadingMore: false,
        error: e.toString().replaceAll('Exception: ', ''),
      );
    }
  }

  // Đánh dấu đã đọc một thông báo
  Future<void> markRead(int id) async {
    await _service.markRead(id);
    state = state.copyWith(
      items: state.items.map((n) => n.id == id ? n.copyWith(isRead: true) : n).toList(),
    );
  }

  // Đánh dấu tất cả đã đọc
  Future<void> markAllRead() async {
    await _service.markAllRead();
    state = state.copyWith(
      items: state.items.map((n) => n.copyWith(isRead: true)).toList(),
    );
  }
}

// ─── Providers ────────────────────────────────
final notificationServiceProvider = Provider((_) => NotificationService());

final notificationListProvider =
    StateNotifierProvider<NotificationNotifier, NotificationState>(
  (ref) => NotificationNotifier(ref.read(notificationServiceProvider)),
);

// Badge số chưa đọc — FutureProvider, tự refresh mỗi khi state thay đổi
final unreadCountProvider = FutureProvider<int>((ref) async {
  // Lắng nghe thay đổi list để tự cập nhật badge
  ref.watch(notificationListProvider);
  return NotificationService().getUnreadCount();
});
