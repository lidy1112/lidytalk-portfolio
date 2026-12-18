import 'package:flutter/foundation.dart';
import 'package:dio/dio.dart';
import 'package:lidytalk/models/notification_model.dart'; // Correct path now
import 'package:lidytalk/services/auth_service.dart'; // To get Dio instance

class NotificationService {
  bool _messageReadEndpointAvailable = true;
  final Dio _dio = AuthService().dio; // Use authenticated Dio instance

  Future<List<NotificationModel>> getNotifications() async {
    const url = '/notifications'; // Relative path to the endpoint
    if (kDebugMode) {
      debugPrint("--- Get Notifications Request ---");
      debugPrint("URL: $url");
    }

    try {
      final response = await _dio.get(url);

      if (kDebugMode) {
        debugPrint("--- Get Notifications Response ---");
        debugPrint("Status Code: ${response.statusCode}");
      }
      // debugPrint("Response Body:\n${response.data}");

      if (response.statusCode == 200 && response.data is List) {
        List<dynamic> jsonList = response.data;
        List<NotificationModel> notifications = jsonList
            .map(
              (json) => NotificationModel.fromJson(json),
            ) // Assuming fromJson exists
            .toList();
        // Optionally sort notifications if needed (e.g., by receivedTime descending)
        notifications.sort((a, b) => b.receivedTime.compareTo(a.receivedTime));
        if (kDebugMode) {
          debugPrint("Fetched ${notifications.length} notifications.");
        }
        return notifications;
      } else {
        throw StateError(
          'Failed to get notifications (status: ${response.statusCode})',
        );
      }
    } on DioException catch (e) {
      if (kDebugMode) {
        debugPrint('Error getting notifications: $e');
        if (e.response != null) {
          debugPrint('Error Response Data: ${e.response?.data}');
        }
      }
      rethrow;
    } catch (e) {
      if (kDebugMode) {
        debugPrint('Unexpected error getting notifications: $e');
      }
      rethrow;
    }
  }

  // Method to clear all notifications for the user
  Future<int?> clearAllNotifications() async {
    const url = '/notifications/clear'; // Relative path to the endpoint
    if (kDebugMode) {
      debugPrint("--- Clear All Notifications Request ---");
      debugPrint("URL: $url");
    }

    try {
      final response = await _dio.delete(url); // Use DELETE method

      if (kDebugMode) {
        debugPrint("--- Clear All Notifications Response ---");
        debugPrint("Status Code: ${response.statusCode}");
        debugPrint("Response Body: ${response.data}");
      }

      // Assuming the API returns 200 OK with a body like { "deletedCount": 5 }
      if (response.statusCode == 200 && response.data is Map) {
        final deletedCount = response.data['deletedCount'] as int?;
        if (kDebugMode) {
          debugPrint("Successfully cleared $deletedCount notifications.");
        }
        return deletedCount;
      } else {
        if (kDebugMode) {
          debugPrint(
            'Failed to clear notifications or invalid response format. Status: ${response.statusCode}',
          );
        }
        return null; // Indicate failure
      }
    } on DioException catch (e) {
      if (kDebugMode) {
        debugPrint('Error clearing notifications: $e');
        if (e.response != null) {
          debugPrint('Error Response Data: ${e.response?.data}');
        }
      }
      return null; // Indicate failure
    } catch (e) {
      if (kDebugMode) {
        debugPrint('Unexpected error clearing notifications: $e');
      }
      return null; // Indicate failure
    }
  }

  // Method to get the unread notification count from the server
  Future<int?> getNotificationCount() async {
    const url = '/notifications/count'; // Relative path to the count endpoint
    if (kDebugMode) {
      debugPrint("--- Get Notification Count Request ---");
      debugPrint("URL: $url");
    }

    try {
      final response = await _dio.get(url);

      if (kDebugMode) {
        debugPrint("--- Get Notification Count Response ---");
        debugPrint("Status Code: ${response.statusCode}");
        debugPrint("Response Body: ${response.data}");
      }

      // Assuming the API returns 200 OK with a body like { "count": 5 }
      if (response.statusCode == 200 && response.data is Map) {
        final count = response.data['count'] as int?;
        if (count != null) {
          if (kDebugMode) {
            debugPrint("Successfully fetched notification count: $count");
          }
          return count;
        } else {
          if (kDebugMode) {
            debugPrint("API response did not contain a valid 'count'.");
          }
          return null; // Indicate unexpected response format
        }
      } else {
        if (kDebugMode) {
          debugPrint(
            'Failed to get notification count or invalid response format. Status: ${response.statusCode}',
          );
        }
        return null; // Indicate failure
      }
    } on DioException catch (e) {
      if (kDebugMode) {
        debugPrint('Error getting notification count: $e');
        if (e.response != null) {
          debugPrint('Error Response Data: ${e.response?.data}');
        }
      }
      return null; // Indicate failure
    } catch (e) {
      if (kDebugMode) {
        debugPrint('Unexpected error getting notification count: $e');
      }
      return null; // Indicate failure
    }
  }

  // Method to mark a single notification as read
  Future<bool> markNotificationAsRead(String notificationId) async {
    final url = '/notifications/$notificationId/read';
    if (kDebugMode) {
      debugPrint("--- Mark Notification Read Request ---");
      debugPrint("URL: $url");
    }

    try {
      final response = await _dio.put(url);

      if (kDebugMode) {
        debugPrint("--- Mark Notification Read Response ---");
        debugPrint("Status Code: ${response.statusCode}");
      }

      if (response.statusCode == 200) {
        if (kDebugMode) {
          debugPrint(
            "Successfully marked notification $notificationId as read.",
          );
        }
        return true;
      } else {
        if (kDebugMode) {
          debugPrint(
            "Failed to mark notification as read. Status: ${response.statusCode}",
          );
        }
        return false;
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint("Error marking notification as read: $e");
      }
      return false;
    }
  }

  Future<bool> markMessageNotificationAsRead(String messageId) async {
    if (_messageReadEndpointAvailable) {
      try {
        final response = await _dio.put(
          '/notifications/messages/${Uri.encodeComponent(messageId)}/read',
        );
        return response.statusCode == 200;
      } on DioException catch (error) {
        if (error.response?.statusCode != 404) {
          debugPrint(
            'Could not mark the message notification as read: ${error.type}',
          );
          return false;
        }
        _messageReadEndpointAvailable = false;
      }
    }

    // Older deployments expose only the notification-ID read endpoint.
    // Fetch current notifications so this also works before the list is cached.
    final notifications = await getNotifications();
    final matches = notifications
        .where((notification) => notification.data?['messageId'] == messageId)
        .toList();
    if (matches.isEmpty) return false;

    for (final notification in matches) {
      if (!notification.isRead &&
          !await markNotificationAsRead(notification.id)) {
        return false;
      }
    }
    return true;
  }

  // Method to mark all notifications as read
  Future<bool> markAllNotificationsAsRead() async {
    const url = '/notifications/read-all';
    if (kDebugMode) {
      debugPrint("--- Mark All Notifications Read Request ---");
      debugPrint("URL: $url");
    }

    try {
      final response = await _dio.put(url);

      if (kDebugMode) {
        debugPrint("--- Mark All Notifications Read Response ---");
        debugPrint("Status Code: ${response.statusCode}");
      }

      if (response.statusCode == 200) {
        if (kDebugMode) {
          debugPrint("Successfully marked all notifications as read.");
        }
        return true;
      } else {
        if (kDebugMode) {
          debugPrint(
            "Failed to mark all notifications as read. Status: ${response.statusCode}",
          );
        }
        return false;
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint("Error marking all notifications as read: $e");
      }
      return false;
    }
  }
}

// Removed the placeholder NotificationModel definition
