import 'package:flutter/services.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';
// flutter_app_badger removed (discontinued). Badge updates are no-ops for now.
// Removed SharedPreferences import
// import 'package:shared_preferences/shared_preferences.dart';
// import 'dart:io'; // No longer needed if FCM is removed for now
// import 'package:firebase_messaging/firebase_messaging.dart'; // Remove FCM import
import 'package:lidytalk/models/notification_model.dart'; // Import from models folder
import 'package:lidytalk/services/notification_service.dart'; // Import NotificationService

class NotificationProvider extends ChangeNotifier {
  final NotificationService _notificationService =
      NotificationService(); // Add service instance
  List<NotificationModel> _notifications = []; // Keep the list
  bool _isLoading = false; // Add loading state for list fetching
  bool _isCountLoading = false; // Add loading state for count fetching
  String? _errorMessage; // Add error message state
  static const _badgeChannel = MethodChannel('com.lidy.lidytalk/badge');
  int _badgeCount = 0; // Add state for badge count from server
  int _badgeRevision = 0;

  // 진행 중인 알림 카운트 동기화 Future 캐싱
  Future<void>? _countSyncFuture;

  // Getters
  List<NotificationModel> get notifications => _notifications;
  bool get isLoading => _isLoading;
  bool get isCountLoading => _isCountLoading; // Getter for count loading state
  String? get errorMessage => _errorMessage;
  // Keep local unread count if needed for other logic, but AppBar uses badgeCount
  int get localUnreadCount => _notifications.where((n) => !n.isRead).length;
  int get badgeCount => _badgeCount; // Getter for the AppBar badge

  final Map<String, Set<String>> _unopenedRoomMessages = {};

  Set<String> unreadMessagesInRoom(String roomId) => {
    ...?_unopenedRoomMessages[roomId],
    for (final notification in _notifications)
      if (!notification.isRead &&
          notification.data?['roomId'] == roomId &&
          notification.data?['messageId'] is String)
        notification.data!['messageId'] as String,
  };

  final Set<String> _readingMessages = {};
  final Set<String> _confirmedReadMessages = {};

  bool _postFrameNotifyScheduled = false;

  /// Notifies listeners immediately unless Flutter is mid-build/layout, in which
  /// case notification is deferred to a post-frame callback.
  void _notifySafely() {
    if (!hasListeners) return;
    bool defer = false;
    try {
      final phase = SchedulerBinding.instance.schedulerPhase;
      defer = phase == SchedulerPhase.persistentCallbacks ||
          phase == SchedulerPhase.midFrameMicrotasks;
    } catch (_) {
      defer = false;
    }
    if (defer) {
      if (_postFrameNotifyScheduled) return;
      _postFrameNotifyScheduled = true;
      SchedulerBinding.instance.addPostFrameCallback((_) {
        _postFrameNotifyScheduled = false;
        if (hasListeners) {
          notifyListeners();
        }
      });
      return;
    }
    notifyListeners();
  }

  NotificationProvider() {
    // Defer initial async fetch past the synchronous build frame.
    Future<void>.microtask(fetchAndUpdateBadgeCount);
  }

  // --- Fetch and Update Badge Count ---
  Future<void> fetchAndUpdateBadgeCount() async {
    if (_countSyncFuture != null) {
      return _countSyncFuture!;
    }

    _countSyncFuture = _fetchAndUpdateBadgeCountInternal();
    try {
      await _countSyncFuture!;
    } finally {
      _countSyncFuture = null;
    }
  }

  Future<void> _fetchAndUpdateBadgeCountInternal() async {
    if (_isCountLoading) return; // Prevent concurrent count fetches

    _isCountLoading = true;
    // Don't clear error message here, let fetchNotifications handle list errors
    // _errorMessage = null;
    _notifySafely(); // Notify UI that count loading started

    try {
      final revisionAtStart = _badgeRevision;
      final count = await _notificationService.getNotificationCount();
      if (count != null && revisionAtStart == _badgeRevision) {
        await updateBadgeCount(count); // Update internal state and app icon
      } else if (count == null) {
        debugPrint("Failed to fetch notification count from server.");
        // Optionally set an error message specific to count fetching
        // _errorMessage = "Failed to update notification count.";
      }
    } catch (e) {
      debugPrint("Error fetching notification count in Provider: $e");
      // Optionally set an error message specific to count fetching
      // _errorMessage = "Error updating notification count.";
    } finally {
      _isCountLoading = false;
      _notifySafely(); // Notify UI that count loading finished
    }
  }

  // --- Update Badge Count (Internal state and App Icon) ---
  // Made private as it should only be called internally after fetching
  Future<void> _updateBadgeCountInternal(int count) async {
    final newCount = count < 0 ? 0 : count; // Ensure count is not negative
    _badgeCount = newCount;
    if (defaultTargetPlatform == TargetPlatform.iOS && !kIsWeb) {
      try {
        await _badgeChannel.invokeMethod<void>('setCount', newCount);
      } on PlatformException catch (error) {
        debugPrint('Could not update the iOS badge: ${error.code}');
      } on MissingPluginException {
        debugPrint('iOS badge channel unavailable.');
      }
    }
  }

  // Public wrapper for internal update (if needed elsewhere, though fetch is preferred)
  Future<void> updateBadgeCount(int count) async {
    await _updateBadgeCountInternal(count);
    _notifySafely(); // Notify UI listeners (like the AppBar badge)
  }

  // --- Fetch Notifications List from Server ---
  Future<void>? _notificationsFetch;

  Future<void> fetchNotifications() async {
    final activeFetch = _notificationsFetch;
    if (activeFetch != null) return activeFetch;
    final fetch = _fetchNotifications();
    _notificationsFetch = fetch;
    try {
      await fetch;
    } finally {
      _notificationsFetch = null;
    }
  }

  Future<void> _fetchNotifications() async {
    if (_isLoading) return; // Prevent concurrent list fetches

    _isLoading = true;
    _errorMessage = null; // Clear previous error
    _notifySafely(); // Notify loading started for the list

    try {
      final notifications = await _notificationService.getNotifications();
      _notifications = [
        for (final notification in notifications)
          if (_confirmedReadMessages.contains(notification.data?['messageId']))
            notification.copyWith(isRead: true)
          else
            notification,
      ];
      for (final notification in _notifications) {
        final roomId = notification.data?['roomId'];
        final messageId = notification.data?['messageId'];
        if (!notification.isRead &&
            roomId is String &&
            roomId.isNotEmpty &&
            messageId is String &&
            messageId.isNotEmpty &&
            !_confirmedReadMessages.contains(messageId)) {
          _unopenedRoomMessages
              .putIfAbsent(roomId, () => <String>{})
              .add(messageId);
        }
      }
      debugPrint(
        "Fetched ${_notifications.length} notifications list in Provider.",
      );
      // After fetching the list, fetch the count to ensure consistency
      // Don't await this, let it run in parallel
      fetchAndUpdateBadgeCount();
    } catch (e) {
      debugPrint("Error fetching notifications list in Provider: $e");
      _errorMessage = "Failed to load notifications: ${e.toString()}";
    } finally {
      _isLoading = false;
      _notifySafely(); // Notify after list fetch completes (or fails)
    }
  }

  // --- Methods to Modify Local State (and potentially call API later) ---
  Future<void> markAsRead(String notificationId) async {
    final index = _notifications.indexWhere((n) => n.id == notificationId);
    if (index != -1 && !_notifications[index].isRead) {
      // Optimistically update local state
      final updatedNotification = _notifications[index].copyWith(isRead: true);
      _notifications[index] = updatedNotification;
      _notifySafely();

      // Call API to mark as read
      final success = await _notificationService.markNotificationAsRead(
        notificationId,
      );

      if (success) {
        // Fetch valid count from server to ensure sync
        await _refreshAfterRead();
      } else {
        // Revert local change if failed? Or just leave it as UI read?
        // Leaving it as read in UI is probably better UX even if sync failed temporarily.
        debugPrint(
          "Failed to mark notification $notificationId as read on server.",
        );
      }
    }
  }

  Future<void> markAllAsRead() async {
    _badgeRevision++;
    // Optimistically mark all as read and clear badge count locally
    bool changed = false;
    for (int i = 0; i < _notifications.length; i++) {
      if (!_notifications[i].isRead) {
        _notifications[i] = _notifications[i].copyWith(isRead: true);
        changed = true;
      }
    }

    if (_badgeCount != 0) {
      await _updateBadgeCountInternal(0);
      changed = true;
    }

    if (changed) {
      _unopenedRoomMessages.clear();
      _notifySafely();
    } else if (_unopenedRoomMessages.isNotEmpty) {
      _unopenedRoomMessages.clear();
    }

    // Call API
    final success = await _notificationService.markAllNotificationsAsRead();

    if (success) {
      await _refreshAfterRead();
    } else {
      debugPrint("Failed to mark all notifications as read on server.");
    }
  }

  Future<void> markRoomInvitationsAsRead(String roomId) async {
    final invitationIds = _notifications
        .where(
          (notification) =>
              !notification.isRead &&
              notification.data?['roomId'] == roomId &&
              notification.data?['type'] == 'chat_invite',
        )
        .map((notification) => notification.id)
        .toList();
    for (final id in invitationIds) {
      await markAsRead(id);
    }
  }

  Future<void> markMessageAsRead(String messageId) async {
    if (_confirmedReadMessages.contains(messageId) ||
        !_readingMessages.add(messageId)) {
      return;
    }
    try {
      if (await _notificationService.markMessageNotificationAsRead(messageId)) {
        _confirmedReadMessages.add(messageId);
        for (final ids in _unopenedRoomMessages.values) {
          ids.remove(messageId);
        }
        _notifications = [
          for (final notification in _notifications)
            if (notification.data?['messageId'] == messageId)
              notification.copyWith(isRead: true)
            else
              notification,
        ];
        _notifySafely();
        await _refreshAfterRead();
      }
    } finally {
      _readingMessages.remove(messageId);
    }
  }

  Future<void> _refreshAfterRead() async {
    await _countSyncFuture;
    await fetchAndUpdateBadgeCount();
  }

  // --- Clear All Notifications ---
  Future<bool> clearNotifications() async {
    if (_isLoading) {
      return false; // Prevent concurrent operations
    }
    if (_isCountLoading) {
      await _countSyncFuture;
    }

    _isLoading = true; // Use main loading flag for this operation
    _errorMessage = null;
    _notifySafely();

    bool success = false;
    try {
      final deletedCount = await _notificationService.clearAllNotifications();
      if (deletedCount != null) {
        _badgeRevision++;
        // API call was successful
        _notifications.clear(); // Clear local list
        _unopenedRoomMessages.clear();
        await updateBadgeCount(
          0,
        ); // Reset badge count (calls FlutterAppBadger.removeBadge)
        debugPrint(
          "Notifications cleared successfully (Count: $deletedCount).",
        );
        success = true;
      } else {
        // API call failed
        _errorMessage = "Failed to clear notifications on the server.";
        debugPrint("Failed to clear notifications on the server.");
      }
    } catch (e) {
      debugPrint("Error clearing notifications in Provider: $e");
      _errorMessage = "An error occurred while clearing notifications.";
    } finally {
      _isLoading = false;
      _notifySafely(); // Notify after operation completes
    }
    return success;
  }
  // --- End Clear All Notifications ---

  void resetForLogout() {
    _badgeRevision++;
    _notifications.clear();
    _unopenedRoomMessages.clear();
    _confirmedReadMessages.clear();
    _errorMessage = null;
    _isLoading = false;
    _isCountLoading = false;
    _badgeCount = 0;
    _notifySafely();
  }

  // 테스트용 더미 알림 추가 (Keep for testing if needed)
  void addDummyNotification() {
    final dummy = NotificationModel(
      id: DateTime.now().millisecondsSinceEpoch.toString(),
      title: '테스트 알림',
      body: '이것은 테스트 알림입니다.',
      receivedTime: DateTime.now(),
    );
    _notifications.insert(0, dummy); // Add to the beginning
    // Increment badge count when adding a dummy notification
    updateBadgeCount(badgeCount + 1);
    // notifyListeners(); // updateBadgeCount already notifies
  }

  // --- Commented out FCM Logic ---
  /*
  String? _fcmToken;
  final FirebaseMessaging _firebaseMessaging = FirebaseMessaging.instance;
  String? get fcmToken => _fcmToken;

  Future<void> _initFCM() async {
    if (Platform.isIOS) {
      NotificationSettings settings = await _firebaseMessaging
          .requestPermission(
            alert: true,
            badge: true,
            sound: true,
            provisional: false,
          );
      print('iOS 푸시 알림 권한 상태: ${settings.authorizationStatus}');
      await FirebaseMessaging.instance
          .setForegroundNotificationPresentationOptions(
            alert: true,
            badge: true,
            sound: true,
          );
    }
    await _getFCMToken();
    FirebaseMessaging.onMessage.listen((RemoteMessage message) {
      print('FCM message received while app is in foreground.');
      // Option 1: Show in-app notification banner
      // Option 2: Refresh the list from server
      fetchNotifications();
    });
     FirebaseMessaging.onMessageOpenedApp.listen((RemoteMessage message) {
       print('FCM message tapped to open app.');
       // Option 1: Navigate based on data
       // Option 2: Refresh the list from server
       fetchNotifications();
    });
  }

  Future<void> _getFCMToken() async {
    try {
      _fcmToken = await _firebaseMessaging.getToken();
      print('FCM 토큰: $_fcmToken');
      // TODO: Send token to your server if needed
      notifyListeners(); // Notify if needed for UI display
    } catch (e) {
      print('FCM 토큰 가져오기 오류: $e');
    }
  }
  */
}
