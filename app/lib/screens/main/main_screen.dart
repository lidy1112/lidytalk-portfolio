import 'package:lidytalk/services/chat_service.dart';
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'dart:io'; // Import Platform
import 'package:flutter/services.dart'; // Import Services for MethodChannel
import 'package:firebase_messaging/firebase_messaging.dart'; // Import Firebase Messaging
// Removed flutter_app_badger import
import 'package:provider/provider.dart'; // Import Provider
import 'package:lidytalk/providers/notification_provider.dart'; // Import NotificationProvider
import 'package:lidytalk/providers/auth_provider.dart'
    as app_auth; // Import AuthProvider with prefix
import 'package:lidytalk/services/auth_service.dart'; // Import AuthService
import 'package:lidytalk/services/socket_service.dart';
import 'package:lidytalk/models/chatroom.dart';
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:lidytalk/widgets/brand_mark.dart';
import 'friends_screen.dart'; // Import the new friends screen
import 'chat_list_screen.dart';
import '../settings/settings_screen.dart'; // Import SettingsScreen
import '../notifications/notification_screen.dart'; // Import NotificationScreen
import '../contacts/add_friend_screen.dart';
import '../chat/chat_screen.dart'; // Import ChatScreen for navigation
import '../call/video_call_screen.dart';
import 'package:lidytalk/services/sound_effect_service.dart';
import 'package:lidytalk/services/video_call_service.dart';
import 'package:flutter_callkit_incoming/flutter_callkit_incoming.dart';
import 'package:flutter_callkit_incoming/entities/entities.dart';
// Import ChatService
import 'package:lidytalk/services/hive_service.dart';
import 'package:lidytalk/widgets/top_banner_ad.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:lidytalk/main.dart'; // Import main.dart for pendingNotificationData
import 'package:lidytalk/services/settings_service.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/providers/subscription_provider.dart';
import 'package:lidytalk/utils/push_notification_labels.dart';
import 'package:lidytalk/utils/system_message_labels.dart';
// Import flutter_app_badger

// Removed unused imports for foreground playback
// import 'package:just_audio/just_audio.dart';
// import 'dart:io';

class MainScreen extends StatefulWidget {
  const MainScreen({super.key});

  @override
  State<MainScreen> createState() => _MainScreenState();
}

// Add WidgetsBindingObserver mixin
class _MainScreenState extends State<MainScreen> with WidgetsBindingObserver {
  // Removed WidgetsBindingObserver
  int _selectedIndex = 1; // Index for BottomNavigationBar
  // GlobalKeys to access child screen states
  final GlobalKey<FriendsListScreenState> _friendsListKey =
      GlobalKey<FriendsListScreenState>();
  // Use the public state class name for the key type
  final GlobalKey<ChatListScreenState> _chatListKey =
      GlobalKey<ChatListScreenState>();

  bool _isJoiningCall = false; // 영상통화 중복 진입 방지 플래그
  bool _isIncomingCallDialogShowing = false; // 영상통화 수신 다이얼로그 표시 여부
  String? _incomingDialogRoomName;

  // MethodChannel for FCM token
  static const fcmChannel = MethodChannel(
    'com.lidy.lidytalk/fcm',
  ); // Match AppDelegate name

  Chatroom? _selectedChatroom;
  String? _selectedTappedMessageId;
  StreamSubscription<String>? _notificationTokenRefresh;
  StreamSubscription<RemoteMessage>? _foregroundNotifications;
  StreamSubscription<RemoteMessage>? _openedNotifications;
  StreamSubscription? _callKitSubscription;
  StreamSubscription<Map<String, dynamic>>? _callEventSubscription;
  StreamSubscription<Map<String, dynamic>>? _friendJoinedSubscription;
  StreamSubscription<Map<String, dynamic>>? _referralRewardSubscription;
  StreamSubscription<List<Friend>>? _newlyRegisteredFriendsSubscription;
  StreamSubscription<Map<String, dynamic>>? _localNotificationSubscription;
  StreamSubscription<String>? _inviteDeepLinkSubscription;
  final Set<String> _shownChatNotifications = {};
  final Set<String> _announcedJoinedFriendKeys = {};
  final Set<String> _announcedReferralRewards = {};
  final Map<String, DateTime> _recentInviteTimestamps = {};
  bool _notificationsSetupDone = false; // 중복 호출 방지 플래그
  LocaleProvider? _localeProvider;
  String? _lastSyncedLocaleTag;

  @override
  void initState() {
    super.initState();

    _callEventSubscription = SocketService().callEventStream.listen(
      (payload) => _handleCallSignalPayload(payload),
    );
    _friendJoinedSubscription = SocketService().friendJoinedStream.listen(
      _handleFriendJoinedEvent,
    );
    _referralRewardSubscription = SocketService().referralRewardStream.listen(
      _handleReferralRewardEvent,
    );
    _newlyRegisteredFriendsSubscription = AuthService()
        .newlyRegisteredFriendsStream
        .listen(_handleNewlyRegisteredFriends);
    _localNotificationSubscription = localNotificationClickController.stream
        .listen((_) {
          if (mounted) _checkPendingNotification();
        });
    _inviteDeepLinkSubscription = inviteDeepLinkController.stream.listen((_) {
      if (mounted) _checkPendingNotification();
    });

    if (DevicePlatform.isMobile) {
      // FCM 메시지 리스너 설정 (Android/iOS)
      _setupFcmListeners();
      // MethodChannel 핸들러 설정
      _setupFcmMethodChannelHandler();
      // 중국 지역에서는 CallKit 이벤트 리스너를 붙이지 않음
      if (isCallKitAllowedForCurrentRegion()) {
        _setupCallKitEventListeners();
        unawaited(_checkPendingAcceptedCallKitCall());
      } else {
        debugPrint(
          '[MainScreen] CallKit disabled for China region. Event listeners not registered.',
        );
      }
    }
    // Keep Socket.IO connected across mobile and desktop while on MainScreen
    // so duplicate-device session revocation arrives immediately.
    SocketService().initSocket();

    // 펜딩된 알림 데이터 확인
    _checkPendingNotification();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<NotificationProvider>().fetchNotifications();
    });
    // Add WidgetsBindingObserver listener
    WidgetsBinding.instance.addObserver(this);
  }

  void _handleFriendJoinedEvent(Map<String, dynamic> payload) {
    _friendsListKey.currentState?.applyFriendJoinedPayload(payload);
    final friendId = payload['friendId']?.toString() ?? '';
    final linkedUserId = payload['linkedUserId']?.toString() ?? '';
    final linkedUser = payload['linkedUser'] is Map
        ? Map<String, dynamic>.from(payload['linkedUser'] as Map)
        : const <String, dynamic>{};
    final nickname = linkedUser['nickname']?.toString().trim() ?? '';
    final fallbackName = payload['name']?.toString().trim() ?? '';
    final displayName = nickname.isNotEmpty ? nickname : fallbackName;
    _showFriendJoinedToast(
      friendId: friendId,
      linkedUserId: linkedUserId,
      displayName: displayName,
    );
    if (payload['referralRewardGranted'] == true) {
      _announceReferralReward(key: 'friend:$friendId:$linkedUserId');
    }
  }

  void _handleReferralRewardEvent(Map<String, dynamic> payload) {
    final expiresKey =
        payload['proExpiresAt']?.toString() ??
        payload['source']?.toString() ??
        'reward';
    _announceReferralReward(key: 'event:$expiresKey');
  }

  void _announceReferralReward({required String key}) {
    if (!mounted) return;
    if (!_announcedReferralRewards.add(key)) return;
    unawaited(context.read<SubscriptionProvider>().refreshStatus());
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        behavior: SnackBarBehavior.floating,
        duration: const Duration(seconds: 5),
        content: Row(
          children: [
            Icon(
              Icons.card_giftcard_rounded,
              color: Theme.of(context).colorScheme.inversePrimary,
              size: 20,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                FeatureLabels.text(context, 'referralProGrantedToast'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _handleNewlyRegisteredFriends(List<Friend> friends) {
    for (final friend in friends) {
      final displayName = friend.linkedUserNickname?.isNotEmpty == true
          ? friend.linkedUserNickname!
          : friend.nickname;
      _showFriendJoinedToast(
        friendId: friend.id,
        linkedUserId: friend.linkedUserId ?? '',
        displayName: displayName,
      );
    }
  }

  void _showFriendJoinedToast({
    required String friendId,
    required String linkedUserId,
    required String displayName,
  }) {
    if (!mounted || displayName.trim().isEmpty) return;
    final dedupeKey = '$friendId:$linkedUserId';
    if (!_announcedJoinedFriendKeys.add(dedupeKey)) return;

    final message = FeatureLabels.text(
      context,
      'friendJoinedLidyTalk',
    ).replaceAll('{name}', displayName.trim());
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        behavior: SnackBarBehavior.floating,
        duration: const Duration(seconds: 4),
        content: Row(
          children: [
            Icon(
              Icons.person_add_alt_1_rounded,
              color: Theme.of(context).colorScheme.inversePrimary,
              size: 20,
            ),
            const SizedBox(width: 10),
            Expanded(child: Text(message)),
          ],
        ),
      ),
    );
  }

  void _dismissIncomingCallDialog({String? roomName}) {
    if (_isIncomingCallDialogShowing && mounted) {
      if (roomName != null &&
          roomName.isNotEmpty &&
          _incomingDialogRoomName != null &&
          _incomingDialogRoomName!.isNotEmpty &&
          _incomingDialogRoomName != roomName) {
        return;
      }
      Navigator.of(context, rootNavigator: true).pop();
      _isIncomingCallDialogShowing = false;
      _incomingDialogRoomName = null;
    }
  }

  ({
    String? roomName,
    String? callerName,
    String? senderId,
    bool isAudio,
  })
  _extractCallKitPayload(dynamic body) {
    final Map<String, dynamic> extra = (body is Map && body['extra'] is Map)
        ? Map<String, dynamic>.from(body['extra'] as Map)
        : (body is Map ? Map<String, dynamic>.from(body) : {});
    final rawRoom = (extra['roomName'] ?? (body is Map ? body['roomName'] : null))
        ?.toString();
    final rawCaller =
        (extra['callerName'] ?? (body is Map ? body['callerName'] : null))
            ?.toString();
    final rawSender =
        (extra['senderId'] ??
                extra['callerId'] ??
                (body is Map ? body['senderId'] : null))
            ?.toString();
    final rawType = (extra['callType'] ?? (body is Map ? body['callType'] : null))
        ?.toString();
    return (
      roomName: rawRoom != null && rawRoom.isNotEmpty ? rawRoom : null,
      callerName: rawCaller != null && rawCaller.isNotEmpty ? rawCaller : null,
      senderId: rawSender != null && rawSender.isNotEmpty ? rawSender : null,
      isAudio: rawType == 'audio',
    );
  }

  static const MethodChannel _fallbackCallChannel = MethodChannel(
    'com.lidy.lidytalk/fallback_call',
  );

  void _setupCallKitEventListeners() {
    if (Platform.isIOS) {
      _fallbackCallChannel.setMethodCallHandler((call) async {
        if (call.method == 'answered' && call.arguments is Map && mounted) {
          final extra = Map<String, dynamic>.from(call.arguments as Map);
          _handleAcceptedCallPayload(extra);
        }
      });
    }
    _callKitSubscription?.cancel();
    _callKitSubscription = FlutterCallkitIncoming.onEvent.listen((event) {
      debugPrint("[CallKit Event] ${event?.event}");
      debugPrint("[CallKit Event Body] ${event?.body}");
      if (event?.event == Event.actionCallAccept) {
        final dynamic body = event?.body;
        if (body == null) {
          debugPrint("[CallKit] Error: event body is null");
          return;
        }
        final data = _extractCallKitPayload(body);
        debugPrint(
          "[CallKit] Extracted - roomName: ${data.roomName}, callerName: ${data.callerName}, senderId: ${data.senderId}, isAudio: ${data.isAudio}",
        );

        if (data.roomName != null) {
          _recentInviteTimestamps.remove(data.roomName);
          SoundEffectService().stop();
          _dismissIncomingCallDialog(roomName: data.roomName);
          debugPrint("[CallKit] Call accepted. Joining room: ${data.roomName}");

          if (data.senderId != null) {
            VideoCallService().sendAccept(
              data.senderId!,
              data.roomName!,
              audioOnly: data.isAudio,
            );
          }

          _joinVideoCall(
            data.roomName!,
            callerName: data.callerName,
            targetUserId: data.senderId,
            audioOnly: data.isAudio,
          );
        } else {
          debugPrint("[CallKit] Error: roomName is null in body: $body");
        }
      } else if (event?.event == Event.actionCallCallback) {
        final dynamic body = event?.body;
        if (body == null) return;
        final data = _extractCallKitPayload(body);
        if (data.roomName != null && data.senderId != null) {
          SoundEffectService().stop();
          _dismissIncomingCallDialog(roomName: data.roomName);
          unawaited(
            VideoCallService().sendInvite(
              data.senderId!,
              data.roomName!,
              audioOnly: data.isAudio,
            ),
          );
          _joinVideoCall(
            data.roomName!,
            callerName: data.callerName,
            targetUserId: data.senderId,
            audioOnly: data.isAudio,
          );
        }
      } else if (event?.event == Event.actionCallDecline) {
        SoundEffectService().stop();
        debugPrint("[CallKit] Call declined.");
        final dynamic body = event?.body;
        if (body != null) {
          final data = _extractCallKitPayload(body);
          _dismissIncomingCallDialog(roomName: data.roomName);
          if (data.roomName != null) {
            _recentInviteTimestamps.remove(data.roomName);
          }
          if (data.senderId != null && data.roomName != null) {
            VideoCallService().sendDecline(data.senderId!, data.roomName!);
          }
        } else {
          _dismissIncomingCallDialog();
        }
      } else if (event?.event == Event.actionCallIncoming) {
        SoundEffectService().stop();
        _dismissIncomingCallDialog();
        debugPrint("[CallKit] Incoming CallKit UI presented.");
      } else if (event?.event == Event.actionCallEnded) {
        SoundEffectService().stop();
        _dismissIncomingCallDialog();
        debugPrint("[CallKit] Call ended.");
      } else if (event?.event == Event.actionCallTimeout) {
        SoundEffectService().stop();
        _dismissIncomingCallDialog();
        debugPrint("[CallKit] Call timeout.");
      } else if (event?.event == Event.actionDidUpdateDevicePushTokenVoip) {
        final dynamic body = event?.body;
        final String? voipToken = body is String
            ? body
            : (body is Map ? body['deviceTokenVoIP']?.toString() : null);
        if (voipToken != null && voipToken.trim().isNotEmpty) {
          debugPrint('[MainScreen] VoIP PushKit token updated.');
          _syncPushTokens(voipTokenOverride: voipToken.trim());
        }
      }
    });
  }

  void _handleAcceptedCallPayload(Map<String, dynamic> extra) {
    final roomName = extra['roomName']?.toString();
    if (roomName == null || roomName.isEmpty || !mounted) return;
    bool isAlreadyInCall = false;
    Navigator.of(context).popUntil((route) {
      if (route.settings.name == '/video_call') {
        isAlreadyInCall = true;
      }
      return true;
    });
    if (isAlreadyInCall) return;

    final callerName =
        (extra['callerName'] ?? extra['senderName'])?.toString();
    final senderId =
        (extra['senderId'] ?? extra['callerId'])?.toString();
    final isAudio = extra['callType']?.toString() == 'audio';
    _recentInviteTimestamps.remove(roomName);
    SoundEffectService().stop();
    if (senderId != null && senderId.isNotEmpty) {
      VideoCallService().sendAccept(senderId, roomName, audioOnly: isAudio);
    }
    unawaited(
      _joinVideoCall(
        roomName,
        callerName: callerName,
        targetUserId: senderId,
        audioOnly: isAudio,
      ),
    );
  }

  Future<void> _checkPendingAcceptedCallKitCall() async {
    if (Platform.isIOS) {
      try {
        final pendingFallback = await _fallbackCallChannel
            .invokeMapMethod<String, dynamic>('consumePendingAnswer');
        if (pendingFallback != null && mounted) {
          _handleAcceptedCallPayload(pendingFallback);
          return;
        }
      } catch (_) {}
    }
    try {
      final calls = await FlutterCallkitIncoming.activeCalls();
      if (calls is! List || calls.isEmpty || !mounted) return;
      for (final item in calls) {
        if (item is! Map) continue;
        final isAccepted = item['isAccepted'] == true;
        if (!isAccepted) continue;
        final extra = (item['extra'] is Map)
            ? Map<String, dynamic>.from(item['extra'] as Map)
            : const <String, dynamic>{};
        final roomName = (extra['roomName'] ?? item['roomName'])?.toString();
        if (roomName == null || roomName.isEmpty) continue;

        bool isAlreadyInCall = false;
        Navigator.of(context).popUntil((route) {
          if (route.settings.name == '/video_call') {
            isAlreadyInCall = true;
          }
          return true;
        });
        if (isAlreadyInCall) return;

        final callerName =
            (extra['callerName'] ?? item['nameCaller'] ?? item['callerName'])
                ?.toString();
        final senderId =
            (extra['senderId'] ?? extra['callerId'] ?? item['senderId'])
                ?.toString();
        final isAudio =
            (extra['callType'] ?? item['callType'])?.toString() == 'audio';
        _recentInviteTimestamps.remove(roomName);
        SoundEffectService().stop();
        if (senderId != null && senderId.isNotEmpty) {
          VideoCallService().sendAccept(senderId, roomName, audioOnly: isAudio);
        }
        unawaited(
          _joinVideoCall(
            roomName,
            callerName: callerName,
            targetUserId: senderId,
            audioOnly: isAudio,
          ),
        );
        return;
      }
    } catch (e) {
      debugPrint('[MainScreen] Failed checking active CallKit calls: $e');
    }
  }

  void _checkPendingNotification() {
    final inviteUserId = pendingInviteUserId;
    if (inviteUserId != null && inviteUserId.isNotEmpty) {
      pendingInviteUserId = null;
      WidgetsBinding.instance.addPostFrameCallback((_) async {
        if (!mounted) return;
        final added = await Navigator.of(context).push<bool>(
          MaterialPageRoute<bool>(
            builder: (_) => AddFriendScreen(initialUserId: inviteUserId),
          ),
        );
        if (added == true && mounted) {
          _friendsListKey.currentState?.refreshFriends();
        }
      });
    }
    final data = pendingNotificationData;
    if (data == null) return;
    pendingNotificationData = null;
    if (data['type'] == 'video_call_invite') {
      final roomName = data['roomName']?.toString();
      final isAudio = data['callType']?.toString() == 'audio';
      final callerName =
          data['callerName']?.toString() ?? data['senderName']?.toString();
      final senderId =
          data['senderId']?.toString() ?? data['callerId']?.toString();
      if (roomName != null && roomName.isNotEmpty) {
        debugPrint('[MainScreen] Pending call invite detected: $roomName');
        if (isCallKitAllowedForCurrentRegion()) {
          unawaited(FlutterCallkitIncoming.endAllCalls());
        }
        if (senderId != null && senderId.isNotEmpty) {
          unawaited(
            VideoCallService().sendAccept(
              senderId,
              roomName,
              audioOnly: isAudio,
            ),
          );
        }
        Future.delayed(const Duration(milliseconds: 500), () {
          if (mounted) {
            _joinVideoCall(
              roomName,
              callerName: callerName,
              targetUserId: senderId,
              audioOnly: isAudio,
            );
          }
        });
      }
    }
  }

  @override
  void dispose() {
    _localeProvider?.removeListener(_onLocaleChanged);
    _localNotificationSubscription?.cancel();
    _inviteDeepLinkSubscription?.cancel();
    // Remove WidgetsBindingObserver listener
    _notificationTokenRefresh?.cancel();
    _foregroundNotifications?.cancel();
    _openedNotifications?.cancel();
    _callKitSubscription?.cancel();
    _callEventSubscription?.cancel();
    _friendJoinedSubscription?.cancel();
    _referralRewardSubscription?.cancel();
    _newlyRegisteredFriendsSubscription?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final localeProvider = Provider.of<LocaleProvider>(context, listen: false);
    if (!identical(_localeProvider, localeProvider)) {
      _localeProvider?.removeListener(_onLocaleChanged);
      _localeProvider = localeProvider..addListener(_onLocaleChanged);
    }
    // AuthProvider의 상태를 감지하여 인증 완료 시 알림/토큰 설정 실행
    final authProvider = Provider.of<app_auth.AuthProvider>(context);
    if (authProvider.status == app_auth.AuthStatus.authenticated) {
      unawaited(_syncPreferredLocaleIfNeeded());
    }
    if (DevicePlatform.isMobile &&
        authProvider.status == app_auth.AuthStatus.authenticated &&
        !_notificationsSetupDone) {
      debugPrint(
        "[MainScreen] 인증 상태 확인됨 (didChangeDependencies). 알림 권한 요청 및 초기 FCM 토큰 처리 시작...",
      );
      _notificationsSetupDone =
          true; // Set flag immediately to prevent re-entry
      _initializeNotificationsAndToken(); // Call the async helper function
    }
  }

  void _onLocaleChanged() {
    unawaited(_syncPreferredLocaleIfNeeded());
  }

  Future<void> _syncPreferredLocaleIfNeeded() async {
    if (!mounted) return;
    final authProvider = Provider.of<app_auth.AuthProvider>(
      context,
      listen: false,
    );
    if (authProvider.status != app_auth.AuthStatus.authenticated) {
      return;
    }
    final nextTag =
        _localeProvider?.localeTag ?? await LocaleProvider.resolveSavedLocaleTag();
    if (nextTag.isEmpty || _lastSyncedLocaleTag == nextTag) {
      return;
    }
    _lastSyncedLocaleTag = nextTag;
    final ok = await AuthService().updateLocale(nextTag);
    if (!ok && _lastSyncedLocaleTag == nextTag) {
      _lastSyncedLocaleTag = null;
    }
  }

  Future<String?> _readVoipToken() async {
    if (!DevicePlatform.isMobile ||
        !Platform.isIOS ||
        !isCallKitAllowedForCurrentRegion()) {
      return null;
    }
    try {
      final raw = await FlutterCallkitIncoming.getDevicePushTokenVoIP();
      if (raw is String && raw.trim().isNotEmpty) {
        return raw.trim();
      }
    } catch (e) {
      debugPrint('[MainScreen] Failed to read VoIP PushKit token: $e');
    }
    return null;
  }

  Future<bool> _syncPushTokens({
    String? fcmToken,
    String? voipTokenOverride,
  }) async {
    if (!mounted) return false;
    final authProvider = Provider.of<app_auth.AuthProvider>(
      context,
      listen: false,
    );
    if (authProvider.status != app_auth.AuthStatus.authenticated) {
      return false;
    }
    final resolvedVoip = voipTokenOverride ?? await _readVoipToken();
    if ((fcmToken == null || fcmToken.isEmpty) &&
        (resolvedVoip == null || resolvedVoip.isEmpty)) {
      return false;
    }
    final resolvedLocale =
        _localeProvider?.localeTag ?? await LocaleProvider.resolveSavedLocaleTag();
    final success = await AuthService().updateFcmToken(
      fcmToken,
      voipToken: resolvedVoip,
      locale: resolvedLocale,
    );
    if (success) {
      _lastSyncedLocaleTag = resolvedLocale;
      if (fcmToken != null && fcmToken.isNotEmpty) {
        await HiveService().saveLastFcmToken(fcmToken);
      }
    }
    return success;
  }

  // Async helper function for initialization
  Future<void> _initializeNotificationsAndToken() async {
    // 1. Request permissions (primarily for iOS)
    await _setupNotificationsAndFcmToken(); // Ensure permissions are requested

    // 2. Get initial FCM / VoIP tokens and update server (after auth confirmed)
    try {
      String? fcmToken = await FirebaseMessaging.instance.getToken();
      if (fcmToken != null) {
        debugPrint("[MainScreen] 초기 FCM 토큰 가져오기 성공.");
      } else {
        debugPrint("[MainScreen] 초기 FCM 토큰 가져오기 실패 (null 반환).");
      }
      final bool success = await _syncPushTokens(fcmToken: fcmToken);
      if (success) {
        debugPrint('[MainScreen] 초기 푸시 토큰 서버 업데이트 성공.');
      } else {
        debugPrint('[MainScreen] 초기 푸시 토큰 서버 업데이트 실패 또는 대기.');
      }
    } catch (e) {
      debugPrint("[MainScreen] 초기 FCM 토큰 가져오기 중 오류 발생: $e");
    }
  }

  // --- App Lifecycle Handling ---
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    debugPrint('앱 라이프사이클 상태 변경: $state');

    if (state == AppLifecycleState.resumed) {
      if (context.read<app_auth.AuthProvider>().status !=
          app_auth.AuthStatus.authenticated) {
        return;
      }
      debugPrint("[MainScreen] 앱 재개됨. 소켓 및 세션 상태 동기화 실행.");
      SocketService().initSocket();
      context.read<app_auth.AuthProvider>().refreshUserProfile();
      context.read<NotificationProvider>().fetchNotifications();
      unawaited(_syncPreferredLocaleIfNeeded());
      _chatListKey.currentState?.loadChatrooms();
      _friendsListKey.currentState?.refreshFriends();
      if (DevicePlatform.isMobile && isCallKitAllowedForCurrentRegion()) {
        unawaited(_checkPendingAcceptedCallKitCall());
      }
      _checkPendingNotification();
    } else if (state == AppLifecycleState.paused) {
      debugPrint("[MainScreen] 앱 일시정지됨. 상태만 기록.");
    }
  }
  // --- End App Lifecycle Handling ---

  // --- 알림 권한 요청 및 FCM 토큰 처리 ---
  Future<void> _setupNotificationsAndFcmToken() async {
    if (!Platform.isIOS && !Platform.isAndroid) {
      return;
    }

    debugPrint("[MainScreen] 알림 권한 요청 시작...");
    final messaging = FirebaseMessaging.instance;
    final settings = await messaging.requestPermission(
      alert: true,
      announcement: false,
      badge: true,
      carPlay: false,
      criticalAlert: false,
      provisional: false,
      sound: true,
    );

    debugPrint('[MainScreen] 알림 권한 상태: ${settings.authorizationStatus}');

    if (settings.authorizationStatus == AuthorizationStatus.authorized ||
        settings.authorizationStatus == AuthorizationStatus.provisional) {
      debugPrint('[MainScreen] 알림 권한 허용됨.');
      if (Platform.isIOS) {
        String? apnsToken = await messaging.getAPNSToken();
        debugPrint('[MainScreen] APNs 토큰 준비됨: ${apnsToken != null}');
        if (apnsToken == null) {
          // Retry briefly after APNs registers on first-launch permission grant.
          Future<void>.delayed(const Duration(seconds: 2), () {
            if (mounted) {
              _syncPushTokens();
            }
          });
        }
      }
    } else {
      debugPrint('[MainScreen] 알림 권한이 부여되지 않았습니다.');
    }
  }
  // --- 알림 권한 요청 및 FCM 토큰 처리 끝 ---

  // --- FCM MethodChannel 핸들러 설정 ---
  Future<void> _setupFcmMethodChannelHandler() async {
    fcmChannel.setMethodCallHandler((call) async {
      if (call.method == 'onToken') {
        final String token = call.arguments;
        debugPrint('[MainScreen] FCM 토큰 수신 (MethodChannel).');

        // 로컬에 저장된 마지막 토큰 확인
        final lastToken = await HiveService().getLastFcmToken();
        if (lastToken == token) {
          debugPrint("[MainScreen] FCM 토큰이 이미 최신 상태입니다 (MethodChannel).");
          return;
        }

        // 인증 상태 확인 후 서버 업데이트 시도
        if (mounted) {
          final authProvider = Provider.of<app_auth.AuthProvider>(
            context,
            listen: false,
          );
          if (authProvider.status == app_auth.AuthStatus.authenticated) {
            debugPrint(
              "[MainScreen] 인증 상태 확인됨 (MethodChannel). 토큰 서버 업데이트 시도...",
            );
            _syncPushTokens(fcmToken: token).then((success) {
              if (success) {
                debugPrint('[MainScreen] FCM 토큰 서버 업데이트 성공 (MethodChannel).');
              } else {
                debugPrint('[MainScreen] FCM 토큰 서버 업데이트 실패 (MethodChannel).');
              }
            });
          } else {
            debugPrint("[MainScreen] 미인증 상태 (MethodChannel). 토큰 업데이트 건너뜁니다.");
          }
        } else {
          debugPrint(
            "[MainScreen] 컨텍스트가 마운트되지 않음 (MethodChannel). 토큰 업데이트 건너뜁니다.",
          );
        }
      }
    });
  }
  // --- FCM MethodChannel 핸들러 설정 끝 ---

  // --- FCM 메시지 리스너 설정 ---
  Future<void> _setupFcmListeners() async {
    // 1. 토큰 갱신 리스너
    _notificationTokenRefresh = FirebaseMessaging.instance.onTokenRefresh
        .listen((fcmToken) {
          debugPrint('[MainScreen] FCM 토큰 갱신됨.');

          // AuthProvider를 통해 인증 상태 확인 후 업데이트 시도
          if (mounted) {
            final authProvider = Provider.of<app_auth.AuthProvider>(
              context,
              listen: false,
            );
            if (authProvider.status == app_auth.AuthStatus.authenticated) {
              debugPrint(
                "[MainScreen] 인증 상태 확인됨 (onTokenRefresh). 갱신된 토큰 서버 업데이트 시도...",
              );
              _syncPushTokens(fcmToken: fcmToken).then((success) {
                if (success) {
                  debugPrint(
                    '[MainScreen] 갱신된 FCM 토큰 서버 업데이트 성공 (onTokenRefresh).',
                  );
                } else {
                  debugPrint(
                    '[MainScreen] 갱신된 FCM 토큰 서버 업데이트 실패 (onTokenRefresh).',
                  );
                }
              });
            } else {
              debugPrint(
                "[MainScreen] 미인증 상태 (onTokenRefresh). 토큰 업데이트 건너뜁니다.",
              );
            }
          } else {
            debugPrint(
              "[MainScreen] 컨텍스트가 마운트되지 않음 (onTokenRefresh). 토큰 업데이트 건너뜁니다.",
            );
          }
        })
        ..onError((err) {
          debugPrint("[MainScreen] FCM 토큰 갱신 리스너 오류: $err");
        });

    // 2. 포그라운드 메시지 처리
    if (!mounted) return;
    _foregroundNotifications = FirebaseMessaging.onMessage.listen((RemoteMessage message) {
      debugPrint('[MainScreen] Foreground 메시지 수신: ${message.messageId}');
      debugPrint(
        '[MainScreen] Foreground data payload: ${message.data}',
      ); // Log data
      // Handle the received message (add to provider, etc.)
      _handleReceivedMessage(
        message,
        openedApp: false,
      ); // openedApp is false for foreground
    });

    // 3. 백그라운드에서 알림 탭 처리
    _openedNotifications = FirebaseMessaging.onMessageOpenedApp.listen((RemoteMessage message) {
      debugPrint('[MainScreen] Background 알림 탭: ${message.messageId}');
      _handleReceivedMessage(message, openedApp: true);
    });

    // 4. 종료 상태에서 알림 탭 처리
    RemoteMessage? initialMessage = await FirebaseMessaging.instance
        .getInitialMessage();
    if (initialMessage != null) {
      debugPrint('[MainScreen] Terminated 알림 탭: ${initialMessage.messageId}');
      _handleReceivedMessage(initialMessage, openedApp: true);
    }
  }
  // --- FCM 메시지 리스너 설정 끝 ---

  void _handleCallSignalPayload(
    Map<String, dynamic> data, {
    bool openedApp = false,
  }) {
    final String? type = data['type']?.toString();
    final String? roomName = data['roomName']?.toString();

    if (type == 'video_call_invite') {
      _handleVideoCallInvite(data, openedApp: openedApp);
      return;
    }

    if (type == 'video_call_accept') {
      SoundEffectService().stop();
      if (roomName != null && roomName.isNotEmpty) {
        _recentInviteTimestamps.remove(roomName);
      }
      _dismissIncomingCallDialog(roomName: roomName);
      if (isCallKitAllowedForCurrentRegion()) {
        unawaited(FlutterCallkitIncoming.endAllCalls());
      }
      return;
    }

    if (type == 'video_call_declined' ||
        type == 'video_call_decline' ||
        type == 'video_call_end') {
      SoundEffectService().stop();
      if (roomName != null && roomName.isNotEmpty) {
        _recentInviteTimestamps.remove(roomName);
      }
      if (isCallKitAllowedForCurrentRegion()) {
        unawaited(FlutterCallkitIncoming.endAllCalls());
      }
      if (!mounted) return;

      if (_isIncomingCallDialogShowing &&
          (_incomingDialogRoomName == null ||
              roomName == null ||
              roomName.isEmpty ||
              _incomingDialogRoomName == roomName)) {
        _dismissIncomingCallDialog(roomName: roomName);
        return;
      }

      if (type == 'video_call_declined' || type == 'video_call_decline') {
        final authProvider = Provider.of<app_auth.AuthProvider>(
          context,
          listen: false,
        );
        if (authProvider.userProfile?.id != null &&
            data['declinerId']?.toString() == authProvider.userProfile!.id) {
          return;
        }

        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(AppLocalizations.of(context)!.videoCallDeclined),
            duration: const Duration(seconds: 2),
          ),
        );
      }
    }
  }

  bool _isDuplicateInvite(String roomName) {
    final now = DateTime.now();
    _recentInviteTimestamps.removeWhere(
      (_, timestamp) => now.difference(timestamp).inSeconds > 20,
    );
    final previous = _recentInviteTimestamps[roomName];
    if (previous != null && now.difference(previous).inSeconds < 15) {
      return true;
    }
    _recentInviteTimestamps[roomName] = now;
    return false;
  }

  void _handleVideoCallInvite(
    Map<String, dynamic> data, {
    bool openedApp = false,
  }) async {
    final String? roomName = data['roomName']?.toString();
    final String? senderName =
        (data['senderName'] ?? data['callerName'])?.toString();
    final bool isAudio = data['callType']?.toString() == 'audio';

    // senderId 찾기: 1. data['senderId'] 2. data['callerId'] 3. roomName 파싱
    String? senderId = data['senderId']?.toString();
    if (senderId == null || senderId.isEmpty) {
      senderId = data['callerId']?.toString();
    }

    if ((senderId == null || senderId.isEmpty) &&
        roomName != null &&
        roomName.startsWith('call_')) {
      try {
        final parts = roomName.split('_');
        // call_ID1_ID2 ...
        if (parts.length >= 3) {
          final authProvider = Provider.of<app_auth.AuthProvider>(
            context,
            listen: false,
          );
          final myId = authProvider.userProfile?.id;
          if (myId != null) {
            // 자신의 ID가 아닌 쪽을 senderId로 간주
            if (parts[1] == myId) {
              senderId = parts[2];
            } else if (parts[2] == myId) {
              senderId = parts[1];
            }
          }
        }
      } catch (e) {
        debugPrint('[MainScreen] Error parsing senderId from roomName: $e');
      }
    }

    debugPrint(
      '[MainScreen] 영상통화 초대 처리 시작: room=$roomName, sender=$senderName, senderId=$senderId, openedApp=$openedApp',
    );

    if (roomName == null || roomName.isEmpty) {
      debugPrint('[MainScreen] roomName이 누락되어 영상통화 초대를 무시합니다.');
      return;
    }

    if (openedApp) {
      debugPrint('[MainScreen] 알림 클릭으로 앱이 열림. 즉시 통화 참여 시도.');
      _recentInviteTimestamps.remove(roomName);
      SoundEffectService().stop();
      if (isCallKitAllowedForCurrentRegion()) {
        unawaited(FlutterCallkitIncoming.endAllCalls());
      }
      if (senderId != null && senderId.isNotEmpty) {
        unawaited(
          VideoCallService().sendAccept(
            senderId,
            roomName,
            audioOnly: isAudio,
          ),
        );
      }
      _joinVideoCall(
        roomName,
        callerName: senderName,
        targetUserId: senderId,
        audioOnly: isAudio,
      );
      return;
    }

    // 이미 영상통화 화면에 있는지 확인
    bool isAlreadyInCall = false;
    if (mounted) {
      Navigator.of(context).popUntil((route) {
        if (route.settings.name == '/video_call') {
          isAlreadyInCall = true;
        }
        return true;
      });
    }

    if (isAlreadyInCall) {
      debugPrint('[MainScreen] 이미 통화 중이므로 초대 팝업을 띄우지 않습니다.');
      return;
    }

    if (_isIncomingCallDialogShowing || _isDuplicateInvite(roomName)) {
      debugPrint('[MainScreen] 중복 영상통화 초대 무시: $roomName');
      return;
    }

    // iOS에서는 PushKit이 포그라운드에서도 네이티브 CallKit 팝업/벨소리를 표시하므로
    // VoIP 토큰이 활성화된 기기에서는 인앱 팝업/벨소리를 중복 띄우지 않습니다.
    if (Platform.isIOS && isCallKitAllowedForCurrentRegion()) {
      final voipToken = await _readVoipToken();
      if (voipToken != null && voipToken.isNotEmpty) {
        debugPrint(
          '[MainScreen] iOS CallKit(PushKit)가 활성 상태라 인앱 수신 팝업을 생략합니다: $roomName',
        );
        return;
      }
      if (!mounted || _isIncomingCallDialogShowing) return;
    }

    // 포그라운드 수신 시 벨소리 재생 및 팝업 표시
    SoundEffectService().playIncomingCallRingtone();

    if (mounted) {
      final pushLabels = PushNotificationLabels.forLocaleTag(
        Localizations.localeOf(context).toLanguageTag(),
      );
      final callerLabel = (senderName != null && senderName.trim().isNotEmpty)
          ? senderName.trim()
          : pushLabels.someone;
      _isIncomingCallDialogShowing = true;
      _incomingDialogRoomName = roomName;
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (context) => AlertDialog(
          title: Text(
            isAudio
                ? pushLabels.voiceCallRequestTitle
                : pushLabels.videoCallRequestTitle,
          ),
          content: Text(
            isAudio
                ? pushLabels.formatVoiceCallBody(callerLabel)
                : pushLabels.formatVideoCallBody(callerLabel),
          ),
          actions: [
            TextButton(
              onPressed: () {
                _isIncomingCallDialogShowing = false;
                _incomingDialogRoomName = null;
                SoundEffectService().stop();
                _recentInviteTimestamps.remove(roomName);
                if (isCallKitAllowedForCurrentRegion()) {
                  unawaited(FlutterCallkitIncoming.endAllCalls());
                }
                Navigator.of(context, rootNavigator: true).pop();
                if (senderId != null && senderId.isNotEmpty) {
                  VideoCallService().sendDecline(senderId, roomName);
                }
              },
              child: Text(
                pushLabels.decline,
                style: const TextStyle(color: Colors.red),
              ),
            ),
            ElevatedButton(
              onPressed: () {
                _isIncomingCallDialogShowing = false;
                _incomingDialogRoomName = null;
                SoundEffectService().stop();
                _recentInviteTimestamps.remove(roomName);
                if (isCallKitAllowedForCurrentRegion()) {
                  unawaited(FlutterCallkitIncoming.endAllCalls());
                }
                Navigator.of(context, rootNavigator: true).pop();
                if (senderId != null && senderId.isNotEmpty) {
                  VideoCallService().sendAccept(
                    senderId,
                    roomName,
                    audioOnly: isAudio,
                  );
                }
                _joinVideoCall(
                  roomName,
                  callerName: callerLabel,
                  targetUserId: senderId,
                  audioOnly: isAudio,
                );
              },
              child: Text(pushLabels.accept),
            ),
          ],
        ),
      ).then((_) {
        _isIncomingCallDialogShowing = false;
        _incomingDialogRoomName = null;
        SoundEffectService().stop();
      });
    }
  }

  Future<void> _joinVideoCall(
    String roomName, {
    String? callerName,
    String? targetUserId,
    bool audioOnly = false,
  }) async {
    if (_isJoiningCall) {
      debugPrint('[MainScreen] _joinVideoCall: 이미 처리 중입니다. 무시합니다.');
      return;
    }
    _isJoiningCall = true;

    debugPrint(
      '[MainScreen] _joinVideoCall 호출됨: roomName=$roomName, callerName=$callerName',
    );

    try {
      // 1. AuthProvider 상태 확인 및 대기
      final authProvider = Provider.of<app_auth.AuthProvider>(
        context,
        listen: false,
      );

      // 만약 아직 로딩 중이라면 잠시 대기 (최대 3초)
      if (authProvider.status == app_auth.AuthStatus.loading ||
          authProvider.status == app_auth.AuthStatus.unknown) {
        debugPrint('[MainScreen] AuthProvider가 아직 로딩 중입니다. 대기 시작...');
        int retryCount = 0;
        while ((authProvider.status == app_auth.AuthStatus.loading ||
                authProvider.status == app_auth.AuthStatus.unknown) &&
            retryCount < 15) {
          await Future.delayed(const Duration(milliseconds: 200));
          retryCount++;
        }
        debugPrint(
          '[MainScreen] 대기 종료. AuthStatus: ${authProvider.status}, Retry: $retryCount',
        );
      }

      final String? currentUserId = authProvider.userProfile?.id;

      if (currentUserId == null) {
        debugPrint(
          '[MainScreen] Error: currentUserId is null after waiting. AuthStatus: ${authProvider.status}',
        );
        // 인증되지 않은 경우 강제로 다시 시도해볼 수 있음 (Hive 데이터가 늦게 로드될 경우 대비)
        _isJoiningCall = false;

        // 만약 여전히 null이라면 사용자에게 알림
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('사용자 정보를 불러올 수 없어 영상통화에 진입할 수 없습니다.')),
          );
        }
        return;
      }

      // Request permissions
      // iOS에서 CallKit 수락 직후 시스템 상태 업데이트가 느릴 수 있으므로 충분한 지연 추가
      if (Platform.isIOS) {
        debugPrint('[MainScreen] iOS 권한 체크 전 시스템 동기화를 위해 대기합니다...');
        await Future.delayed(const Duration(milliseconds: 1000));
      }

      PermissionStatus cameraStatus = await Permission.camera.status;
      PermissionStatus micStatus = await Permission.microphone.status;

      // iOS 특화: 이미 권한이 있는데도 status가 부정확하게 나올 경우를 대비한 재시도 로직
      if (Platform.isIOS) {
        int retry = 0;
        while (!cameraStatus.isGranted &&
            !cameraStatus.isLimited &&
            retry < 3) {
          debugPrint('[MainScreen] iOS 카메라 권한 재확인 중... ($retry)');
          await Future.delayed(const Duration(milliseconds: 500));
          cameraStatus = await Permission.camera.status;
          retry++;
        }
        retry = 0;
        while (!micStatus.isGranted && !micStatus.isLimited && retry < 3) {
          debugPrint('[MainScreen] iOS 마이크 권한 재확인 중... ($retry)');
          await Future.delayed(const Duration(milliseconds: 500));
          micStatus = await Permission.microphone.status;
          retry++;
        }
      }

      debugPrint('[MainScreen] 현재 권한 상태: 카메라=$cameraStatus, 마이크=$micStatus');

      if ((!audioOnly && !cameraStatus.isGranted && !cameraStatus.isLimited) ||
          (!micStatus.isGranted && !micStatus.isLimited)) {
        debugPrint('[MainScreen] 권한이 없어 요청을 시작합니다.');
        Map<Permission, PermissionStatus> statuses = await [
          if (!audioOnly) Permission.camera,
          Permission.microphone,
        ].request();

        cameraStatus = statuses[Permission.camera] ?? cameraStatus;
        micStatus = statuses[Permission.microphone] ?? micStatus;
        debugPrint('[MainScreen] 권한 요청 결과: 카메라=$cameraStatus, 마이크=$micStatus');
      }

      // 최종 권한 확인 (isLimited, isProvisional 포함 여부 체크)
      bool hasCamera =
          audioOnly ||
          cameraStatus.isGranted ||
          cameraStatus.isLimited ||
          cameraStatus.isProvisional;
      bool hasMic =
          micStatus.isGranted || micStatus.isLimited || micStatus.isProvisional;

      if (!hasCamera || !hasMic) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: const Text('영상통화를 위해 카메라와 마이크 권한이 필요합니다.'),
              action: SnackBarAction(
                label: '설정',
                onPressed: () => openAppSettings(),
              ),
            ),
          );
        }
        _isJoiningCall = false;
        return;
      }

      // 로딩 표시
      if (mounted) {
        showDialog(
          context: context,
          barrierDismissible: false,
          builder: (context) =>
              const Center(child: CircularProgressIndicator()),
        );
      }

      final token = await VideoCallService().getLiveKitToken(
        roomName,
        currentUserId,
      );

      if (!mounted) {
        _isJoiningCall = false;
        return;
      }
      Navigator.of(context, rootNavigator: true).pop(); // 로딩 닫기

      if (token != null) {
        debugPrint('[MainScreen] LiveKit 토큰 획득 성공. VideoCallScreen으로 이동합니다.');
        await Navigator.of(context, rootNavigator: true).push(
          MaterialPageRoute(
            settings: const RouteSettings(name: '/video_call'),
            builder: (context) => VideoCallScreen(
              roomName: roomName,
              participantIdentity: currentUserId,
              token: token,
              targetUserId: targetUserId,
              callerName: callerName,
              audioOnly: audioOnly,
              isCaller: false,
            ),
          ),
        );
      } else {
        debugPrint('[MainScreen] Error: LiveKit 토큰을 가져오지 못했습니다.');
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                SystemMessageLabels.callConnectFailed(context, 'token'),
              ),
            ),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        // 혹시 로딩 다이얼로그가 떠있을 수 있으므로 안전하게 pop 시도 (실제로는 Navigator 상태 확인 필요)
        try {
          Navigator.of(context, rootNavigator: true).pop();
        } catch (_) {}
      }
      debugPrint('Error joining video call: $e');
    } finally {
      _isJoiningCall = false;
    }
  }

  // Removed _handleForegroundAudioPlayback helper function

  Future<void> _handleReceivedMessage(RemoteMessage message, {bool openedApp = false}) async {
    if (!mounted) return;
    debugPrint('[MainScreen] 메시지 처리 시작: ${message.messageId}');
    // Log the entire data payload
    debugPrint(
      '[MainScreen] Received notification data payload: ${message.data}',
    );

    // Extract necessary data for potential pre-download and navigation
    final String? roomId = message.data['roomId'] as String?;
    final String? type = message.data['type'] as String?;

    if (type == 'video_call_invite' ||
        type == 'video_call_accept' ||
        type == 'video_call_declined' ||
        type == 'video_call_decline' ||
        type == 'video_call_end') {
      _handleCallSignalPayload(
        Map<String, dynamic>.from(message.data),
        openedApp: openedApp,
      );
      return;
    }

    if (!openedApp && roomId != null && ChatService().isRoomMuted(roomId)) return;
    final chatMessageId = message.data['messageId'];
    if (!openedApp && chatMessageId is String && chatMessageId.isNotEmpty) {
      if (!_shownChatNotifications.add(chatMessageId)) return;
      SoundEffectService().playMessageNotification(messageId: chatMessageId);
      if (_shownChatNotifications.length > 100) {
        _shownChatNotifications.remove(_shownChatNotifications.first);
      }
    }

    // Pre-download logic is removed from here, handled in background/foreground listeners

    // Add notification to the provider regardless of type
    // final notificationProvider = Provider.of<NotificationProvider>(
    //   context,
    //   listen: false,
    // ); // Provider is not needed here as adding is handled internally

    // Try to create NotificationMessage from notification or data payload
    String? title;
    String? body;

    final notificationLabels = PushNotificationLabels.forLocaleTag(
      _localeProvider?.localeTag,
    );

    if (message.notification != null) {
      title = message.notification!.title;
      body = message.notification!.body;
    } else if (message.data.containsKey('title') &&
        message.data.containsKey('body')) {
      // Attempt to get title/body from data payload if notification is null
      title = message.data['title'] as String?;
      body = message.data['body'] as String?;
      debugPrint('[MainScreen] notification 객체는 없지만 data에서 title/body 추출 시도.');
    } else {
      // Fallback if no title/body provided - attempt to use sender/content from data
      // NOTE: Assumes backend sends 'senderName' and 'content' in the data payload
      title =
          message.data['senderName'] as String? ??
          notificationLabels.newMessageFallbackTitle;
      body = message.data['content'] as String? ?? '';
      debugPrint(
        '[MainScreen] Using senderName/content from data for notification display.',
      );
    }

    // --- Fetch Latest Badge Count on Message Received ---
    // Regardless of whether 'badge' is in the data, fetch the latest count from the server.
    debugPrint(
      "Foreground/Opened: Message received. Fetching latest notification count...",
    );
    // Use try-catch although provider method handles errors internally
    try {
      // Don't await, let it run in the background
      Provider.of<NotificationProvider>(
        context,
        listen: false,
      ).fetchNotifications();
      if (message.data['roomId'] is String) {
        _chatListKey.currentState?.loadChatrooms();
      _friendsListKey.currentState?.refreshFriends();
      }
    } catch (e) {
      debugPrint("Foreground/Opened: Error triggering badge count fetch: $e");
    }
    // --- End Fetch Badge Count ---

    // --- Show In-App Notification (Snackbar) if app is in foreground ---
    // Skip snackbar for video call invites as they have their own UI
    final isViewingMessage = chatMessageId is String &&
        roomId != null &&
        ChatScreen.isShowingRoom(roomId);
    if (!openedApp &&
        !isViewingMessage &&
        mounted &&
        (title != null || body != null) &&
        type != 'video_call_invite') {
      final hidePreview =
          message.data['previewHidden'] == 'true' ||
          await SettingsService().getHideNotificationPreview();
      if (!mounted) return;
      final displayTitle = hidePreview ? 'LidyTalk' : title;
      final displayBody =
          hidePreview ? FeatureLabels.text(context, 'maskedNotificationBody') : body;
      debugPrint('[MainScreen] Showing foreground notification Snackbar.');
      // Ensure we have context before showing Snackbar
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return; // Check again if mounted before showing
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min, // Important for Snackbar height
              children: [
                if (displayTitle != null)
                  Text(displayTitle, style: TextStyle(fontWeight: FontWeight.bold)),
                if (displayBody != null) Text(displayBody),
              ],
            ),
            action: (roomId != null)
                ? SnackBarAction(
                    // Only show action if we can navigate
                    label: notificationLabels.viewAction,
                    onPressed: () => ChatScreen.openFromNotification(
                      context,
                      message.data,
                    ),
                  )
                : null, // No action if no roomId
          ),
        );
      });
    }
    // --- End In-App Notification ---

    // Notification adding is handled by NotificationProvider's listeners.
    // This method should only handle actions specific to MainScreen, like navigation.
    // Removed the redundant notification adding logic.

    // Keep the log for missing title/body for debugging purposes if needed
    if (title == null || body == null) {
      debugPrint(
        '[MainScreen] 알림 처리 중 title 또는 body 정보 부족 (알림 추가는 Provider가 처리). Data: ${message.data}',
      );
    }

    if (openedApp) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        if (roomId != null && roomId.isNotEmpty) {
          ChatScreen.openFromNotification(context, message.data);
        } else {
          Navigator.pushNamed(context, '/notifications');
        }
      });
      WidgetsBinding.instance.ensureVisualUpdate();
    }
  }
  // --- FCM 메시지 리스너 설정 끝 ---

  void _onItemTapped(int index) {
    FocusManager.instance.primaryFocus?.unfocus();
    if (index == 0) _friendsListKey.currentState?.refreshFriends();
    // If the chat list tab (index 1) is tapped, refresh its content
    if (index == 1) {
      // Use the GlobalKey to access ChatListScreen's state and call its public method
      _chatListKey.currentState?.loadChatrooms();
      _friendsListKey.currentState?.refreshFriends();
    }
    setState(() {
      _selectedIndex = index;
    });
  }

  void _handleSplitRoomSelected(Chatroom room, {String? tappedMessageId}) {
    setState(() {
      _selectedIndex = 1;
      _selectedChatroom = room;
      _selectedTappedMessageId = tappedMessageId;
    });
  }

  Widget _buildSplitEmptyState(BuildContext context, AppLocalizations l10n) {
    final colors = Theme.of(context).colorScheme;
    return Scaffold(
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const BrandMark(size: 64),
              const SizedBox(height: 16),
              Text(
                'LidyTalk',
                style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                l10n.chatsTitle,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                  color: colors.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final isWide = DevicePlatform.isTabletLayout(context);
    final appBarTitle = _selectedIndex == 1 ? l10n.chatsTitle : l10n.friendsTitle;

    List<Widget> appBarActions = [
      Consumer<NotificationProvider>(
        builder: (context, notificationProvider, child) {
          return Badge(
            label: Text(
              notificationProvider.badgeCount.toString(),
            ), // Use badgeCount
            isLabelVisible:
                notificationProvider.badgeCount > 0, // Use badgeCount
            child: IconButton(
              icon: const Icon(Icons.notifications),
              tooltip: l10n.notificationsTitle,
              onPressed: () {
                Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (context) => const NotificationScreen(),
                  ),
                );
              },
            ),
          );
        },
      ),
      if (_selectedIndex == 0) IconButton(
        icon: const Icon(Icons.person_add_alt_1),
        tooltip: 'Add Friend',
        onPressed: () {
          _friendsListKey.currentState?.showAddFriendOptions(context);
        },
      ),
      IconButton(
        icon: const Icon(Icons.settings),
        tooltip: 'Settings',
        onPressed: () {
          Navigator.of(context).push(
            MaterialPageRoute(builder: (context) => const SettingsScreen()),
          );
        },
      ),
    ];

    final contentPages = IndexedStack(
      index: _selectedIndex,
      children: [
        FriendsListScreen(
          key: _friendsListKey,
          onSelectChatroom: isWide ? _handleSplitRoomSelected : null,
        ),
        ChatListScreen(
          key: _chatListKey,
          selectedRoomId: isWide ? _selectedChatroom?.id : null,
          onSelectChatroom: isWide ? _handleSplitRoomSelected : null,
        ),
      ],
    );

    final masterScaffold = Scaffold(
      appBar: AppBar(
        title: Text(appBarTitle),
        actions: appBarActions,
      ),
      body: Column(
        children: [
          if (!isWide) const TopBannerAd(),
          Expanded(child: contentPages),
        ],
      ),
      bottomNavigationBar: isWide
          ? null
          : Container(
              decoration: BoxDecoration(
                border: Border(
                  top: BorderSide(
                    color: Theme.of(context).colorScheme.outlineVariant,
                  ),
                ),
              ),
              child: BottomNavigationBar(
                items: <BottomNavigationBarItem>[
                  BottomNavigationBarItem(
                    icon: const Icon(Icons.people),
                    label: l10n.friendsTitle,
                  ),
                  BottomNavigationBarItem(
                    icon: const Icon(Icons.chat_bubble),
                    label: l10n.chatsTitle,
                  ),
                ],
                currentIndex: _selectedIndex,
                onTap: _onItemTapped,
              ),
            ),
    );

    if (!isWide) {
      return masterScaffold;
    }

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            const TopBannerAd(),
            Expanded(
              child: Row(
                children: [
                  NavigationRail(
                    selectedIndex: _selectedIndex,
                    onDestinationSelected: _onItemTapped,
                    labelType: NavigationRailLabelType.all,
                    destinations: [
                      NavigationRailDestination(
                        icon: const Icon(Icons.people_outline),
                        selectedIcon: const Icon(Icons.people),
                        label: Text(l10n.friendsTitle),
                      ),
                      NavigationRailDestination(
                        icon: const Icon(Icons.chat_bubble_outline),
                        selectedIcon: const Icon(Icons.chat_bubble),
                        label: Text(l10n.chatsTitle),
                      ),
                    ],
                  ),
                  const VerticalDivider(width: 1),
                  SizedBox(width: 340, child: masterScaffold),
                  const VerticalDivider(width: 1),
                  Expanded(
                    child: _selectedChatroom != null
                        ? ChatScreen(
                            key: ValueKey(
                              'split-${_selectedChatroom!.id}-${_selectedTappedMessageId ?? ''}',
                            ),
                            chatroomId: _selectedChatroom!.id,
                            chatroomName: _selectedChatroom!.name ?? '',
                            participants: _selectedChatroom!.participants,
                            tappedMessageId: _selectedTappedMessageId,
                            embedded: true,
                            onRoomLeft: () {
                              setState(() {
                                _selectedChatroom = null;
                                _selectedTappedMessageId = null;
                              });
                              _chatListKey.currentState?.loadChatrooms();
                              _friendsListKey.currentState?.refreshFriends();
                            },
                          )
                        : _buildSplitEmptyState(context, l10n),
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
