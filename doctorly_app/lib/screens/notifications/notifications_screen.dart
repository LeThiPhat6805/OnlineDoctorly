import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../providers/notification_provider.dart';
import '../../models/notification_model.dart';
import '../../core/formatters.dart';
import '../../widgets/states.dart';

class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  final _scrollCtrl = ScrollController();

  @override
  void initState() {
    super.initState();
    // Tải thông báo khi mở màn
    Future.microtask(() => ref.read(notificationListProvider.notifier).load());
    // Phân trang: tải thêm khi cuộn gần cuối
    _scrollCtrl.addListener(() {
      if (_scrollCtrl.position.pixels >= _scrollCtrl.position.maxScrollExtent - 200) {
        ref.read(notificationListProvider.notifier).load(reset: false);
      }
    });
  }

  @override
  void dispose() {
    _scrollCtrl.dispose();
    super.dispose();
  }

  // Xuất file .ics cho lịch hẹn — tạo file tạm trong thư mục temp
  Future<void> _exportIcs(NotificationModel notif) async {
    if (notif.appointmentId == null) return;

    // Nội dung ICS tối giản
    final now = DateTime.now().toUtc();
    final stamp = _icsDate(now);
    // Thời gian sự kiện: lấy ngày hiện tại + 1 ngày tới làm mặc định
    // (không có datetime trong notification model; thực tế cần parse từ content)
    final start = _icsDate(now.add(const Duration(days: 1)));
    final end = _icsDate(now.add(const Duration(days: 1, hours: 1)));

    final ics = '''BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Doctorly//VI
BEGIN:VEVENT
UID:doctorly-apt-${notif.appointmentId}@doctorly
DTSTAMP:$stamp
DTSTART:$start
DTEND:$end
SUMMARY:${notif.title}
DESCRIPTION:${notif.content.replaceAll('\n', '\\n')}
END:VEVENT
END:VCALENDAR''';

    try {
      final dir = Directory.systemTemp;
      final file = File('${dir.path}/doctorly_apt_${notif.appointmentId}.ics');
      await file.writeAsString(ics);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Đã lưu file lịch: ${file.path}'),
            action: SnackBarAction(label: 'OK', onPressed: () {}),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể xuất file: $e'), backgroundColor: Colors.red),
        );
      }
    }
  }

  String _icsDate(DateTime dt) {
    return '${dt.year}'
        '${dt.month.toString().padLeft(2, '0')}'
        '${dt.day.toString().padLeft(2, '0')}'
        'T${dt.hour.toString().padLeft(2, '0')}'
        '${dt.minute.toString().padLeft(2, '0')}'
        '${dt.second.toString().padLeft(2, '0')}Z';
  }

  Future<void> _markAllRead() async {
    try {
      await ref.read(notificationListProvider.notifier).markAllRead();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Đã đánh dấu tất cả là đã đọc')),
        );
        ref.invalidate(unreadCountProvider);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể đánh dấu đã đọc: $e'), backgroundColor: Colors.red),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(notificationListProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Thông báo'),
        actions: [
          if (state.items.any((n) => !n.isRead))
            TextButton(
              onPressed: _markAllRead,
              child: const Text('Đọc tất cả'),
            ),
        ],
      ),
      body: Builder(builder: (_) {
        if (state.isLoading) return const FullScreenLoader();
        if (state.error != null && state.items.isEmpty) {
          return ErrorState(
            message: state.error!,
            onRetry: () => ref.read(notificationListProvider.notifier).load(),
          );
        }
        if (state.items.isEmpty) {
          return const EmptyState(
            message: 'Không có thông báo nào',
            icon: Icons.notifications_off_outlined,
          );
        }

        return RefreshIndicator(
          onRefresh: () => ref.read(notificationListProvider.notifier).load(),
          child: ListView.separated(
            controller: _scrollCtrl,
            padding: const EdgeInsets.symmetric(vertical: 8),
            itemCount: state.items.length + (state.hasMore ? 1 : 0),
            separatorBuilder: (_, __) => const Divider(height: 1),
            itemBuilder: (ctx, i) {
              if (i == state.items.length) {
                return const Padding(
                  padding: EdgeInsets.all(16),
                  child: Center(child: CircularProgressIndicator()),
                );
              }
              final notif = state.items[i];
              return _NotificationTile(
                notification: notif,
                onTap: () async {
                  if (!notif.isRead) {
                    try {
                      await ref.read(notificationListProvider.notifier).markRead(notif.id);
                      ref.invalidate(unreadCountProvider);
                    } catch (e) {
                      if (mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Không thể đánh dấu đã đọc: $e'), backgroundColor: Colors.red),
                        );
                      }
                    }
                  }
                },
                onAddToCalendar: notif.appointmentId != null
                    ? () => _exportIcs(notif)
                    : null,
              );
            },
          ),
        );
      }),
    );
  }
}

// ─── Tile thông báo ───────────────────────────
class _NotificationTile extends StatelessWidget {
  final NotificationModel notification;
  final VoidCallback onTap;
  final VoidCallback? onAddToCalendar;

  const _NotificationTile({
    required this.notification,
    required this.onTap,
    this.onAddToCalendar,
  });

  IconData _iconFor(String type) {
    switch (type) {
      case 'appointment_confirmed':
        return Icons.check_circle_outline;
      case 'appointment_cancelled':
        return Icons.cancel_outlined;
      case 'appointment_reminder':
        return Icons.alarm;
      case 'appointment_completed':
        return Icons.done_all;
      default:
        return Icons.notifications_outlined;
    }
  }

  Color _colorFor(String type) {
    switch (type) {
      case 'appointment_confirmed':
        return Colors.blue;
      case 'appointment_cancelled':
        return Colors.red;
      case 'appointment_reminder':
        return Colors.orange;
      case 'appointment_completed':
        return Colors.green;
      default:
        return Colors.grey;
    }
  }

  @override
  Widget build(BuildContext context) {
    final n = notification;
    final isRead = n.isRead;
    final color = _colorFor(n.type);

    return InkWell(
      onTap: onTap,
      child: Container(
        color: isRead ? null : Theme.of(context).colorScheme.primaryContainer.withOpacity(0.15),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Icon loại thông báo
            Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: color.withOpacity(0.1),
                shape: BoxShape.circle,
              ),
              child: Icon(_iconFor(n.type), color: color, size: 22),
            ),
            const SizedBox(width: 12),
            // Nội dung
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          n.title,
                          style: TextStyle(
                            fontWeight: isRead ? FontWeight.normal : FontWeight.bold,
                            fontSize: 14,
                          ),
                        ),
                      ),
                      if (!isRead)
                        Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: Theme.of(context).colorScheme.primary,
                            shape: BoxShape.circle,
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(n.content, style: const TextStyle(fontSize: 13, color: Colors.grey), maxLines: 2, overflow: TextOverflow.ellipsis),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      Text(
                        formatDateTime(n.createdAt.toLocal()),
                        style: const TextStyle(fontSize: 11, color: Colors.grey),
                      ),
                      if (onAddToCalendar != null) ...[
                        const SizedBox(width: 10),
                        GestureDetector(
                          onTap: onAddToCalendar,
                          child: Row(
                            children: [
                              Icon(Icons.calendar_today, size: 12, color: Theme.of(context).colorScheme.primary),
                              const SizedBox(width: 4),
                              Text(
                                'Thêm vào lịch',
                                style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.primary),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
