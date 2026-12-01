// Model Thông báo
class NotificationModel {
  final int id;
  final String type;
  final String title;
  final String content;
  final bool isRead;
  final int? appointmentId;
  final DateTime createdAt; // UTC → dùng .toLocal()

  const NotificationModel({
    required this.id,
    required this.type,
    required this.title,
    required this.content,
    required this.isRead,
    this.appointmentId,
    required this.createdAt,
  });

  factory NotificationModel.fromJson(Map<String, dynamic> json) =>
      NotificationModel(
        id: json['id'] as int,
        type: json['type'] as String,
        title: json['title'] as String,
        content: json['content'] as String,
        isRead: json['isRead'] as bool,
        appointmentId: json['appointmentId'] as int?,
        createdAt: DateTime.parse(json['createdAt'] as String),
      );

  NotificationModel copyWith({bool? isRead}) => NotificationModel(
    id: id,
    type: type,
    title: title,
    content: content,
    isRead: isRead ?? this.isRead,
    appointmentId: appointmentId,
    createdAt: createdAt,
  );
}
