// For @required

// Assuming fromJson factory constructor is needed for NotificationService
// If you use hive_generator, you might need @HiveType and @HiveField annotations here.

// @HiveType(typeId: 1) // Example Hive Type ID
class NotificationModel {
  // @HiveField(0)
  final String id;
  // @HiveField(1)
  final String title;
  // @HiveField(2)
  final String body;
  // @HiveField(3)
  final Map<String, dynamic>? data;
  // @HiveField(4)
  final DateTime receivedTime;
  // @HiveField(5)
  final bool isRead;

  NotificationModel({
    required this.id,
    required this.title,
    required this.body,
    this.data,
    required this.receivedTime,
    this.isRead = false,
  });

  // Assuming a fromJson factory constructor exists for NotificationService
  factory NotificationModel.fromJson(Map<String, dynamic> json) {
    // Basic type checking and handling potential nulls more robustly
    return NotificationModel(
      id:
          json['id'] as String? ??
          'missing_id_${DateTime.now().millisecondsSinceEpoch}',
      title: json['title'] as String? ?? 'No Title',
      body: json['body'] as String? ?? '',
      data:
          json['data'] != null && json['data'] is Map
              ? Map<String, dynamic>.from(json['data'])
              : null,
      receivedTime: DateTime.tryParse(
            (json['receivedTime'] ?? json['createdAt'])?.toString() ?? '',
          ) ??
          DateTime.now(),
      isRead: json['isRead'] as bool? ?? false,
    );
  }

  NotificationModel copyWith({
    String? id,
    String? title,
    String? body,
    Map<String, dynamic>? data,
    DateTime? receivedTime,
    bool? isRead,
  }) {
    return NotificationModel(
      id: id ?? this.id,
      title: title ?? this.title,
      body: body ?? this.body,
      data: data ?? this.data,
      receivedTime: receivedTime ?? this.receivedTime,
      isRead: isRead ?? this.isRead,
    );
  }
}
