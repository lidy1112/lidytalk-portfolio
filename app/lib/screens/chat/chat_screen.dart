import 'dart:async';
import 'dart:math' show Random;
import 'package:flutter/services.dart' show Clipboard, ClipboardData;
import 'package:lidytalk/utils/chat_action_labels.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/services/video_call_service.dart';
import 'package:lidytalk/screens/call/video_call_screen.dart';
import 'package:lidytalk/screens/safety/safety_actions.dart';
import 'package:lidytalk/utils/safety_labels.dart';
import 'conversation_browser_screen.dart';
import 'package:lidytalk/widgets/flat_avatar.dart';
import 'package:lidytalk/utils/chat_room_title.dart';
import 'package:lidytalk/utils/chat_labels.dart';
import 'package:lidytalk/providers/notification_provider.dart';
import 'package:lidytalk/providers/subscription_provider.dart';
import 'package:lidytalk/utils/subscription_labels.dart';
import 'package:lidytalk/widgets/pro_upgrade_sheet.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:lidytalk/providers/auth_provider.dart'
    as app_auth; // Use prefix
// Adjust path
// Import for Firebase Auth Exception
// Import intl_phone_field
// Import PhoneNumber
import 'dart:io'; // Import for File
// Import for pow in _formatBytes
import 'package:dio/dio.dart'; // Import Dio for FormData and download
import 'package:lidytalk/screens/chat/widgets/media_attachment_picker_screen.dart';
import 'package:file_picker/file_picker.dart'; // Import file_picker
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/user_profile.dart'; // Import UserProfile
import 'package:lidytalk/services/chat_service.dart';
import 'package:lidytalk/services/socket_service.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/settings_service.dart'; // Import SettingsService
// Import HeadphoneService
import 'package:lidytalk/services/hive_service.dart'; // HiveService import 추가
import 'package:path_provider/path_provider.dart'; // Import path_provider
import 'package:path/path.dart' as p; // Import path package for basename
import 'package:permission_handler/permission_handler.dart';
import 'package:image_gallery_saver_plus/image_gallery_saver_plus.dart'; // Import image_gallery_saver_plus
// Import record package
// Import just_audio
import 'package:cached_network_image/cached_network_image.dart'; // Import for pre-caching
import 'package:lidytalk/widgets/top_banner_ad.dart';
import 'package:lidytalk/models/friend.dart'; // Import Friend model

// Import the new widgets
import 'widgets/message_list_view.dart';
import 'widgets/message_input_area.dart';
import 'invite_friends_screen.dart'; // Import the new invite screen
import 'mixins/audio_handler_mixin.dart'; // Import the audio handler mixin
import 'mixins/chat_connection_mixin.dart'; // Import the connection handler mixin

import 'package:lidytalk/models/chatroom.dart'; // Import ChatroomParticipant
import 'package:lidytalk/l10n/app_localizations.dart'; // Import for localization
import 'package:open_file/open_file.dart'; // Import for opening files
// Import for picking images
import 'package:lidytalk/services/translation_service.dart'; // Import for translation
import 'package:lidytalk/utils/device_platform.dart';
import 'package:lidytalk/utils/manual_localizations.dart'; // Manual localizations for UI strings
import 'package:lidytalk/utils/system_message_labels.dart';
import 'package:lidytalk/utils/voice_message_labels.dart';

// Helper enum for upload choice (top-level)
enum _UploadChoice { photo, file }

class ChatScreen extends StatefulWidget {
  final String chatroomId;
  final String chatroomName; // To display in AppBar
  final List<ChatroomParticipant> participants; // Add participants parameter
  final String?
  tappedMessageId; // Optional ID of message tapped from notification
  final String? tappedMessageType; // Optional type of message tapped
  final bool embedded;
  final VoidCallback? onRoomLeft;

  const ChatScreen({
    super.key,
    required this.chatroomId,
    required this.chatroomName,
    required this.participants, // Make it required
    this.tappedMessageId, // Add optional parameter
    this.tappedMessageType, // Add optional parameter
    this.embedded = false,
    this.onRoomLeft,
  });

  static String routeName(String roomId) => '/chatrooms/$roomId';

  static final Set<String> _openingNotificationRooms = {};
  static final Map<String, _ChatScreenState> _openRooms = {};

  static bool isShowingRoom(String roomId) {
    final screen = _openRooms[roomId];
    return screen != null &&
        screen.mounted &&
        ModalRoute.of(screen.context)?.isCurrent == true;
  }

  static Future<void> openFromNotification(
    BuildContext context,
    Map<String, dynamic> data,
  ) async {
    final roomId = data['roomId'];
    if (roomId is! String || roomId.isEmpty) return;

    final navigator = Navigator.of(context);
    final name = routeName(roomId);
    if (!_openingNotificationRooms.add(roomId)) return;

    try {
      final service = ChatService();
      final messageId = data['messageId'] is String
          ? data['messageId'] as String
          : null;
      final existing = _openRooms[roomId];
      final route = existing?.mounted == true
          ? ModalRoute.of(existing!.context)
          : null;
      if (route?.isActive == true && route?.navigator == navigator) {
        navigator.popUntil((candidate) => candidate == route);
        await existing!._focusMessage(messageId);
        return;
      }

      final rooms = await service.getChatrooms();
      final room =
          rooms.where((room) => room.id == roomId).firstOrNull ??
          await service.getChatroomDetails(roomId);
      if (!context.mounted) return;
      if (room == null) {
        final l10n = AppLocalizations.of(context)!;
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(l10n.failedToConnectChat)));
        return;
      }

      final messageType = data['messageType'];
      navigator.push(
        MaterialPageRoute<void>(
          settings: RouteSettings(name: name),
          builder: (context) => ChatScreen(
            chatroomId: room.id,
            chatroomName: room.name ?? '',
            participants: room.participants,
            tappedMessageId: messageId,
            tappedMessageType: messageType is String ? messageType : null,
          ),
        ),
      );
    } finally {
      _openingNotificationRooms.remove(roomId);
    }
  }

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen>
    with
        WidgetsBindingObserver,
        AudioHandlerMixin<ChatScreen>,
        ChatConnectionMixin<ChatScreen> {
  final TranslationService _translationService = TranslationService();
  final Set<String> _translatingIds = {}; // messageIds currently translating
  final Set<String> _autoTranslatedAttemptedIds = {};
  final List<ChatMessage> _autoTranslateQueue = [];
  bool _isProcessingAutoTranslateQueue = false;
  bool _lastAutoTranslateActive = false;
  // Add the new mixin
  // Add the mixin
  final TextEditingController _messageController = TextEditingController();
  final ScrollController _scrollController = ScrollController(
    keepScrollOffset: false,
  );
  final FocusNode _messageFocusNode = FocusNode(); // Add FocusNode
  final ChatService _chatService = ChatService();
  bool _isExportingConversation = false;
  final SocketService _socketService =
      SocketService(); // Get SocketService instance
  final SettingsService _settingsService =
      SettingsService(); // Add SettingsService instance
  final HiveService _hiveService = HiveService(); // HiveService 인스턴스 추가
  final AuthService _authService = AuthService(); // AuthService 인스턴스 추가
  // StreamSubscription? _messageSubscription; // Moved to mixin
  // StreamSubscription? _connectionStatusSubscription; // Moved to mixin
  List<ChatMessage> _messages =
      []; // State for all messages (Keep for now, managed via getter/setter)
  bool _isLoading =
      true; // State for loading (Keep for now, managed via getter/setter)
  bool _isSending = false;
  bool _isUploading = false; // Keep this for non-audio file uploads
  String? _currentUserId;
  // late AudioRecorder _audioRecorder; // Moved to mixin
  // late DateTime _recordingStartTime; // Moved to mixin
  // bool _isRecording = false; // Moved to mixin
  // String? _recordingPath; // Moved to mixin
  Map<String, UserProfile> _participantsMap =
      {}; // Map to store participants by ID (Corrected type)
  late List<ChatroomParticipant> _currentParticipants = List.of(
    widget.participants,
  );
  // AutoPlayAudioOption _autoPlayOption = AutoPlayAudioOption.always; // Moved to mixin
  // Timer? _recordingTimer; // Moved to mixin
  // bool _isReconnecting = false; // Moved to mixin
  // StreamSubscription? _reconnectingSubscription; // Moved to mixin
  final Set<String> _processedMessageIds =
      {}; // Track IDs processed by the listener (Keep for now, managed via getter)

  // Audio Playback State (Using just_audio) - Moved to mixin
  // final ja.AudioPlayer _audioPlayer = ja.AudioPlayer();
  // ja.PlayerState? _playerState; // Moved to mixin
  // String? _playingMessageId; // Moved to mixin
  // StreamSubscription? _playerStateSubscription; // Moved to mixin

  // Flag for pre-caching
  bool _imagesPrecached = false;

  // --- Add state for current user's friends ---
  List<Friend> _currentUserFriends = [];
  // --- End add state ---

  // Typing, read receipts, pin, rename, mentions
  final Map<String, String> _typingUsers = {};
  final Map<String, Timer> _typingExpiryTimers = {};
  DateTime? _lastTypingSentAt;
  Timer? _typingStopTimer;
  bool _localTypingActive = false;
  Map<String, DateTime> _participantReadStates = {};
  Timer? _markReadDebounce;
  Map<String, dynamic>? _pinnedNotice;
  bool _pinBannerDismissed = false;
  String? _roomNameOverride;
  String? _botLanguage;
  final Map<String, String> _pendingMentions = {}; // userId -> nickname
  String? _mentionQuery;
  int _mentionTriggerIndex = -1;
  StreamSubscription<TypingEvent>? _typingEvents;
  StreamSubscription<ReadReceiptEvent>? _readReceiptEvents;
  StreamSubscription<RoomRenamedEvent>? _roomRenamedEvents;
  StreamSubscription<RoomPinChangedEvent>? _roomPinEvents;

  // --- Getters required by AudioHandlerMixin ---
  @override
  ChatService get chatService => _chatService;
  @override
  SettingsService get settingsService => _settingsService;
  @override
  AuthService get authService => _authService;
  @override
  String? get currentUserId => _currentUserId;
  @override
  String get chatroomId => widget.chatroomId;
  @override
  Function(VoidCallback) get updateState => setState;
  @override
  BuildContext get screenContext => context;
  @override
  bool get isComponentMounted => mounted;
  @override
  Future<void> onUploadedMessageSaved(ChatMessage message) async {
    await processAndAddMessage(message);
    if (mounted) _jumpToLatest();
    _ensureRealtimeOrFallbackSync();
  }

  void _ensureRealtimeOrFallbackSync() {
    if (!_socketService.isConnected && !_socketService.isInBackground) {
      unawaited(_socketService.initSocket());
    }
    Future.delayed(const Duration(seconds: 3), () {
      if (mounted && !_socketService.isConnected) {
        unawaited(loadInitialMessages());
      }
    });
  }
  // --- End Getters for AudioHandlerMixin ---

  // --- Getters/Setters required by ChatConnectionMixin ---
  @override
  SocketService get socketService => _socketService;
  @override
  HiveService get hiveService => _hiveService;
  @override
  List<ChatMessage> get messages => _messages;
  @override
  void setMessages(List<ChatMessage> newMessages) {
    final deleted = _hiveService.deletedMessageIds(widget.chatroomId);
    newMessages = newMessages.where((m) => !deleted.contains(m.id)).toList();
    if (deleted.contains(replyTarget?.id)) {
      replyTarget = null;
      _saveDraft();
    }
    _pendingNewMessages.removeAll(deleted);
    final away = _isAwayFromLatest;
    final knownIds = _messages.map((message) => message.id).toSet();
    final previousLatest = _messages.lastOrNull?.timestamp;
    final appendedMessages = newMessages.where(
      (message) =>
          message.senderId != null &&
          !knownIds.contains(message.id) &&
          (previousLatest == null ||
              !message.timestamp.isBefore(previousLatest)),
    );
    final pending = <String>{
      if (!_openingChat && away)
        for (final message in appendedMessages)
          if (message.senderId != _currentUserId) message.id,
    };
    setState(() {
      _messages = {
        for (final message in newMessages) message.id: message,
      }.values.toList();
      _pendingNewMessages.addAll(pending);
      if (!_openingChat && !away && appendedMessages.isNotEmpty) {
        _followIncoming = true;
        _scheduleMarkRead(upTo: appendedMessages.last.timestamp);
      }
    });
    _scheduleAutoTranslations(newMessages);
  }

  @override
  Set<String> get processedMessageIds => _processedMessageIds;
  @override
  void Function() get scrollToBottom => _scrollToBottom;
  @override
  void Function(ChatMessage) get handleTappedAudioNotification =>
      (ChatMessage message) {
        // This logic might need adjustment if _handleTappedNotification
        // did more than just call _playAudio. For now, assume it just plays.
        playAudio(message);
      };
  @override
  void Function(bool) get setIsLoading => (bool loading) {
    setState(() {
      _isLoading = loading;
    });
  };
  @override
  FocusNode get messageFocusNode => _messageFocusNode;
  // --- End Getters/Setters for ChatConnectionMixin ---

  void _saveDraft() {
    final user = _currentUserId;
    if (user != null) {
      unawaited(_hiveService.saveDraft(user, widget.chatroomId, _messageController.text, replyTarget?.id)
          .catchError((Object error) => debugPrint('Draft save failed: ${error.runtimeType}')));
    }
  }

  @override
  void clearSentReply(ChatMessage? target) {
    super.clearSentReply(target);
    if (mounted) _saveDraft();
  }

  @override
  void initState() {
    debugPrint("** ChatScreen: initState 호출됨, 채팅방 ID: ${widget.chatroomId}");
    super.initState();
    _reactionEvents = _socketService.reactionChanges.stream
        .where((room) => room == widget.chatroomId).listen((_) => _loadReactions());
    _reactionConnections = _socketService.connectionStatusStream
        .where((connected) => connected).listen((_) => _loadReactions());
    _loadReactions();
    _participantReadStates = {
      for (final p in widget.participants)
        p.userId: p.lastReadAt ?? DateTime.fromMillisecondsSinceEpoch(0),
    };
    _typingEvents = _socketService.typingStream
        .where((e) => e.roomId == widget.chatroomId && e.userId != _currentUserId)
        .listen(_onRemoteTyping);
    _readReceiptEvents = _socketService.readReceiptStream
        .where((e) => e.roomId == widget.chatroomId)
        .listen((e) {
          if (!mounted) return;
          setState(() {
            final current = _participantReadStates[e.userId];
            if (current == null || e.lastReadAt.isAfter(current)) {
              _participantReadStates[e.userId] = e.lastReadAt;
            }
          });
        });
    _roomRenamedEvents = _socketService.roomRenamedStream
        .where((e) => e.roomId == widget.chatroomId)
        .listen((e) {
          if (mounted) setState(() => _roomNameOverride = e.name);
        });
    _roomPinEvents = _socketService.roomPinChangedStream
        .where((e) => e.roomId == widget.chatroomId)
        .listen((e) {
          if (mounted) {
            setState(() {
              _pinnedNotice = e.pinnedMessage;
              _pinBannerDismissed = false;
            });
          }
        });
    _loadReadStatesAndPin();
    ChatScreen._openRooms[widget.chatroomId] = this;
    _botLanguage = _chatService.botLanguageForRoom(widget.chatroomId);
    _chatService.refreshRoomSettings(widget.chatroomId).then((_) {
      if (!mounted) return;
      final latest = _chatService.botLanguageForRoom(widget.chatroomId);
      if (latest != _botLanguage) {
        setState(() => _botLanguage = latest);
      }
    });
    _messageFocusNode.addListener(_handleComposerFocus);
    WidgetsBinding.instance.addObserver(this);
    _currentUserId = Provider.of<app_auth.AuthProvider>(
      context,
      listen: false,
    ).userProfile?.id;
    if (_currentUserId case final user?) {
      final draft = _hiveService.draft(user, widget.chatroomId);
      if (draft != null) {
        _messageController.value = TextEditingValue(text: draft.text,
            selection: TextSelection.collapsed(offset: draft.text.length));
        if (draft.replyId case final id?) {
          replyTarget = _hiveService.cachedReply(widget.chatroomId, id);
          if (replyTarget == null) _saveDraft();
        }
      }
    }
    _messageController.addListener(_saveDraft);
    _messageController.addListener(_onComposerChanged);
    // _audioRecorder = AudioRecorder(); // Moved to mixin init
    // _setupJustAudioListeners(); // Moved to mixin init
    initAudioHandler(); // Initialize the audio mixin

    // Initialize participants map asynchronously (keep initial _isLoading = true from field declaration)
    _initializeParticipantsMap()
        .then((_) {
          if (mounted) {
            debugPrint(
              "** ChatScreen: Participants map initialization completed",
            );
            setState(() {
              _isLoading =
                  false; // Set loading state to false after participants are initialized
            });
          }
        })
        .catchError((error) {
          debugPrint(
            "** ChatScreen: Error during participants map initialization: $error",
          );
          if (mounted) {
            setState(() {
              _isLoading =
                  false; // Set loading state to false even if initialization fails
            });
          }
        });

    // Defer async chat/notification setup until after the first frame so
    // initial loading notifications never fire synchronously inside build().
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _openChat();
      _loadCurrentUserFriends();
    });

    // 소켓 이벤트 수신 리스너 설정 (Moved to connection mixin init)
    // _listenForConnectionStatus();

    // 소켓 연결을 보장하고 채팅방 설정 (Moved to connection mixin init)
    // _setupInitialConnection();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _precacheProfileImages();
    bool autoTranslateActive = false;
    try {
      autoTranslateActive =
          Provider.of<SubscriptionProvider>(context).autoTranslateActive;
    } catch (_) {}
    if (autoTranslateActive && !_lastAutoTranslateActive && _messages.isNotEmpty) {
      _autoTranslatedAttemptedIds.clear();
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _scheduleAutoTranslations(_messages);
      });
    }
    _lastAutoTranslateActive = autoTranslateActive;
  }

  @override
  void dispose() {
    _reactionEvents.cancel();
    _reactionConnections.cancel();
    _typingEvents?.cancel();
    _readReceiptEvents?.cancel();
    _roomRenamedEvents?.cancel();
    _roomPinEvents?.cancel();
    _markReadDebounce?.cancel();
    _typingStopTimer?.cancel();
    for (final timer in _typingExpiryTimers.values) {
      timer.cancel();
    }
    if (_localTypingActive) {
      _socketService.emitTyping(widget.chatroomId, false);
    }
    if (ChatScreen._openRooms[widget.chatroomId] == this) {
      ChatScreen._openRooms.remove(widget.chatroomId);
    }
    debugPrint("** ChatScreen: 화면 해제 중");

    // 채팅방 나가기 (소켓이 재연결 중이더라도 현재 방 구독 상태를 즉시 정리)
    debugPrint("** ChatScreen: 채팅방 나감: ${widget.chatroomId}");
    _socketService.leaveRoom(widget.chatroomId);

    // 메시지 구독 취소 (Moved to mixin dispose)
    // _messageSubscription?.cancel();
    // _connectionStatusSubscription?.cancel();
    // _reconnectingSubscription?.cancel();
    // _recordingTimer?.cancel(); // Handled by AudioHandlerMixin dispose
    // _playerStateSubscription?.cancel(); // Handled by AudioHandlerMixin dispose
    disposeChatConnection(); // Dispose connection mixin resources
    // Shared SocketService stays connected for MainScreen (sessionRevoked,
    // real-time badge updates, tablet split view) after leaving this room.

    // 포커스 노드 해제
    _messageFocusNode.dispose();
    _messageController.dispose();
    _scrollController.dispose();

    // 오디오 플레이어 리소스 해제
    // _audioRecorder.dispose(); // Moved to mixin dispose
    // _audioPlayer.dispose(); // Moved to mixin dispose
    disposeAudioHandler(); // Dispose the mixin resources

    // 앱 라이프사이클 옵저버 제거
    WidgetsBinding.instance.removeObserver(this);

    super.dispose();
  }

  String? _focusedMessageId;
  String? _unreadDividerMessageId;
  String? _latestAnchorId;
  bool _openingChat = true;
  bool _followIncoming = false;
  int _scrollRequest = 0;
  final Set<String> _pendingNewMessages = {};

  bool get _isAwayFromLatest {
    if (!_scrollController.hasClients) return false;
    final position = _scrollController.position;
    if (!position.hasContentDimensions) return false;
    final distance = position.axisDirection == AxisDirection.up
        ? position.extentBefore
        : position.extentAfter;
    return distance > 56;
  }

  Future<void> _openChat() async {
    try {
      final provider = context.read<NotificationProvider>();
      await Future.wait([
        initChatConnection(),
        if (widget.tappedMessageId == null) provider.fetchNotifications(),
      ]);
      if (!mounted) return;
      if (ModalRoute.of(context)?.isCurrent == true) {
        await provider.markRoomInvitationsAsRead(widget.chatroomId);
        if (!mounted) return;
      }
      if (widget.tappedMessageId != null) {
        await _focusMessage(widget.tappedMessageId);
      } else {
        final unread = provider.unreadMessagesInRoom(widget.chatroomId);
        _unreadDividerMessageId = _messages
            .where((message) => unread.contains(message.id))
            .firstOrNull
            ?.id;
      }
    } catch (error) {
      debugPrint('Could not initialize chat position: $error');
    } finally {
      if (mounted) {
        setState(() {
          _openingChat = false;
          if (_focusedMessageId == null) {
            _latestAnchorId = _messages.lastOrNull?.id;
          }
        });
        _scheduleMarkRead(upTo: _messages.lastOrNull?.timestamp);
      }
    }
  }

  Future<void> _focusMessage(String? messageId) async {
    if (messageId == null || messageId.isEmpty) return;

    if (!_messages.any((item) => item.id == messageId)) {
      final message = await _chatService.getMessageById(
        widget.chatroomId,
        messageId,
      );
      if (!mounted) return;
      if (message == null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(AppLocalizations.of(context)!.failedToConnectChat),
          ),
        );
        return;
      }
      if (!_messages.any((item) => item.id == messageId)) {
        final updated = [..._messages, message]
          ..sort((a, b) => a.timestamp.compareTo(b.timestamp));
        processedMessageIds.add(messageId);
        setMessages(updated);
        try {
          await _hiveService.addChatMessage(widget.chatroomId, message);
        } catch (error) {
          debugPrint('Could not cache notification message: $error');
        }
      }
    }

    if (!mounted) return;
    _scrollRequest++;
    setState(() {
      _focusedMessageId = messageId;
      _followIncoming = false;
    });
    if (_scrollController.hasClients) _scrollController.jumpTo(0);
  }

  void _markVisibleMessageAsRead(String messageId) {
    if (!mounted ||
        ModalRoute.of(context)?.isCurrent != true ||
        WidgetsBinding.instance.lifecycleState != AppLifecycleState.resumed) {
      return;
    }
    if (_pendingNewMessages.contains(messageId)) {
      setState(() => _pendingNewMessages.remove(messageId));
    }
    final provider = context.read<NotificationProvider>();
    if (messageId == _focusedMessageId ||
        provider.unreadMessagesInRoom(widget.chatroomId).contains(messageId)) {
      provider.markMessageAsRead(messageId);
    }
  }

  // --- Updated Pre-cache Profile Images ---
  void _precacheProfileImages() {
    if (_imagesPrecached) return;
    debugPrint("** ChatScreen: Scheduling profile image pre-caching...");
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      debugPrint(
        "** ChatScreen: Running profile image pre-caching callback...",
      );
      for (var participant in widget.participants) {
        if (participant.user.profileImageUrl != null &&
            participant.user.profileImageUrl!.isNotEmpty) {
          try {
            debugPrint(
              "** ChatScreen: Pre-caching image for ${participant.user.nickname}: ${participant.user.profileImageUrl}",
            );
            precacheImage(
              CachedNetworkImageProvider(
                AppConfig.resolveUrl(participant.user.profileImageUrl!),
              ),
              context,
              onError: (exception, stackTrace) {
                debugPrint(
                  '** ChatScreen: Error pre-caching image for ${participant.user.nickname}: $exception',
                );
              },
            );
          } catch (e) {
            debugPrint(
              "** ChatScreen: Error during precacheImage call for ${participant.user.nickname}: $e",
            );
          }
        } else {
          debugPrint(
            "** ChatScreen: Skipping pre-cache for ${participant.user.nickname} (no image URL)",
          );
        }
      }
      if (mounted) {
        _imagesPrecached = true;
        debugPrint(
          "** ChatScreen: Finished pre-caching profile images (flag set).",
        );
      } else {
        debugPrint(
          "** ChatScreen: Component unmounted before pre-caching finished.",
        );
      }
    });
  }
  // --- End Updated Pre-cache Profile Images ---

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    debugPrint('앱 라이프사이클 상태 변경: $state');

    // AudioHandlerMixin에서 오디오 일시정지 로직이 있는지 확인 필요
    // 현재 AudioHandlerMixin에는 handleAppLifecycleState가 정의되어 있지 않은 것으로 보임.
    // 만약 있다면 호출하고, 없다면 직접 처리.
    if (state == AppLifecycleState.paused) {
      stopRecordingPreview();
      pauseAudio();
    }

    // 앱이 다시 활성화될 때 소켓 연결 및 채팅방 참가 다시 확인
    if (state == AppLifecycleState.resumed) {
      debugPrint("** ChatScreen: 앱 재개됨. 소켓 연결 확인 중...");

      // SocketService의 joinRoom은 이제 내부적으로 activeRoomIds를 관리하므로
      // resumed 시점에 socketService.connect()가 호출되면 자동으로 재입장함.
      // SocketService.didChangeAppLifecycleState에서도 connect()를 호출함.
    }
  }

  // --- Connection/Message Handling Logic --- // MOVED TO MIXIN

  // --- Translation Logic ---
  String _localeToTargetLang(Locale locale) {
    if (locale.languageCode == 'pt' && locale.countryCode == 'BR') {
      return 'pt-BR';
    }
    return locale.languageCode.isEmpty ? 'en' : locale.languageCode;
  }

  Future<void> _onTranslatePressed(ChatMessage message) async {
    await _translateMessage(message, silent: false);
  }

  void _scheduleAutoTranslations(List<ChatMessage> candidates) {
    if (!mounted) return;
    SubscriptionProvider? subscription;
    try {
      subscription = Provider.of<SubscriptionProvider>(context, listen: false);
    } catch (_) {
      return;
    }
    if (!subscription.autoTranslateActive) return;

    final locale = Localizations.localeOf(context);
    final target = _localeToTargetLang(locale);
    final queuedIds = _autoTranslateQueue.map((m) => m.id).toSet();

    // Translate newest untranslated non-self messages first (cap batch at 15 per load).
    var added = 0;
    for (final message in candidates.reversed) {
      if (added >= 15) break;
      if (!_isAutoTranslateEligible(message, target)) continue;
      if (queuedIds.contains(message.id)) continue;
      _autoTranslatedAttemptedIds.add(message.id);
      _autoTranslateQueue.add(message);
      queuedIds.add(message.id);
      added++;
    }

    if (_autoTranslateQueue.isNotEmpty && !_isProcessingAutoTranslateQueue) {
      unawaited(_drainAutoTranslateQueue());
    }
  }

  bool _isAutoTranslateEligible(ChatMessage message, String targetLang) {
    if (message.id.isEmpty) return false;
    if (message.senderId == _currentUserId) return false;
    if (_translatingIds.contains(message.id)) return false;
    if (_autoTranslatedAttemptedIds.contains(message.id)) return false;
    final type = (message.messageType ?? '').toLowerCase();
    if (type == 'file' || type == 'image' || type == 'video' || type == 'system') {
      return false;
    }
    final content = message.content.trim();
    if (content.isEmpty || FeatureLabels.isCallRecording(
      messageType: message.messageType,
      content: message.content,
      fileName: message.fileName,
      filePath: message.filePath,
    )) {
      return false;
    }
    return message.translationFor(targetLang) == null;
  }

  Future<void> _drainAutoTranslateQueue() async {
    _isProcessingAutoTranslateQueue = true;
    try {
      while (mounted && _autoTranslateQueue.isNotEmpty) {
        final next = _autoTranslateQueue.removeAt(0);
        await _translateMessage(next, silent: true);
      }
    } finally {
      _isProcessingAutoTranslateQueue = false;
    }
  }

  Future<void> _translateMessage(
    ChatMessage message, {
    required bool silent,
  }) async {
    if (message.id.isEmpty) return;
    if (_translatingIds.contains(message.id)) return; // already in progress
    if (message.content.trim().isEmpty) return;

    final locale = Localizations.localeOf(context);
    final target = _localeToTargetLang(locale);
    if (message.translationFor(target) != null) return;

    setState(() {
      _translatingIds.add(message.id);
    });
    try {
      final result = await _translationService.translate(
        text: message.content,
        targetLang: target,
        sourceLang: 'auto',
      );
      if (!mounted) return;

      // DB에 번역 내용 저장
      message.translatedContent = result.translatedText;
      message.sourceLanguage = result.sourceLang ?? 'auto';
      message.targetLanguage = target;
      if (message.translationFor(target) == null) return;
      await _hiveService.updateChatMessage(widget.chatroomId, message);
      if (!mounted) return;

      // UI 상태 업데이트: 메모리 내 메시지 리스트의 인스턴스 정보도 업데이트
      setState(() {
        final index = _messages.indexWhere((m) => m.id == message.id);
        if (index != -1) {
          _messages[index] = message;
        }
      });
    } catch (e) {
      if (!mounted || silent) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            ManualLocalizations.getTranslation(
              context,
              'translationFailed',
              args: {'error': e.toString()},
            ),
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _translatingIds.remove(message.id));
    }
  }

  // --- Sending/File Handling Logic --- (Keep these in ChatScreen for now)
  Future<void> _sendMessage() async {
    final target = replyTarget;
    final draft = _messageController.text;
    final room = widget.chatroomId;
    final messageText = draft.trim();
    if (messageText.isEmpty || _isSending) {
      return;
    }
    setState(() => _isSending = true);
    debugPrint(
      "Sending message: $messageText to chatroom: ${widget.chatroomId}",
    );
    try {
      final mentionIds = _pendingMentions.entries
          .where((e) => messageText.contains('@${e.value}'))
          .map((e) => e.key)
          .toList();
      final ChatMessage? sentMessage = await _chatService.sendMessage(
        widget.chatroomId,
        messageText,
        replyToId: target?.id,
        mentions: mentionIds,
      );
      if (sentMessage != null) {
        _pendingMentions.clear();
      }
      if (_localTypingActive) {
        _localTypingActive = false;
        _socketService.emitTyping(widget.chatroomId, false);
      }
      if (!mounted && sentMessage != null && _currentUserId != null) {
        final saved = _hiveService.draft(_currentUserId!, room);
        if (saved?.text == draft && saved?.replyId == target?.id) {
          await _hiveService.saveDraft(_currentUserId!, room, '', null);
        }
      }
      if (mounted) {
        if (sentMessage != null) {
          clearSentReply(target);
          debugPrint(
            "** ChatScreen: Message sent via HTTP POST successfully (ID: ${sentMessage.id}).",
          );
          if (_messageController.text == draft) _messageController.clear();

          // 사용자 요구사항: 메시지 전송 후 DB에 저장(이미 ChatService에서 수행함)하고
          // 이걸 다시 로드해서 보여줘야 함.
          // ChatConnectionMixin의 _processAndAddMessage를 활용하여 UI 갱신 유도
          // 단, WebSocket에서도 동일한 메시지가 올 것이므로 중복 처리가 잘 되어야 함.
          // (이미 HiveService.addChatMessage와 processAndAddMessage에서 중복 방지 및 전체 로드 수행)
          await processAndAddMessage(sentMessage);
          if (mounted) _jumpToLatest();
          _ensureRealtimeOrFallbackSync();
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Failed to send message.')),
          );
        }
      }
    } catch (e) {
      debugPrint("Error sending message: $e");
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error sending message: ${e.toString()}')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isSending = false);
      }
    }
  }

  Future<void> _pickAndUploadFile() async {
    if (_isUploading) return;

    // Show choice between picking a photo and picking a file
    _UploadChoice? choice = await showModalBottomSheet(
      context: context,
      builder: (ctx) {
        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.photo_library),
                title: Text(
                  ManualLocalizations.getTranslation(
                    context,
                    'pickPhotoOrVideo',
                  ),
                ),
                onTap: () => Navigator.of(ctx).pop(_UploadChoice.photo),
              ),
              const Divider(height: 1),
              ListTile(
                leading: const Icon(Icons.attach_file),
                title: Text(
                  ManualLocalizations.getTranslation(context, 'pickFile'),
                ),
                onTap: () => Navigator.of(ctx).pop(_UploadChoice.file),
              ),
              const SizedBox(height: 8),
            ],
          ),
        );
      },
    );

    if (choice == null) return;

    switch (choice) {
      case _UploadChoice.photo:
        await _pickPhotoAndUpload();
        break;
      case _UploadChoice.file:
        await _pickGeneralFileAndUpload();
        break;
    }
  }

  Future<void> _pickPhotoAndUpload() async {
    if (_isUploading) return;
    setState(() => _isUploading = true);
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.media,
        allowMultiple: true,
      );
      if (!mounted || result == null) return;
      final files = result.files.where((file) => file.path != null).toList();
      if (files.isEmpty) return;
      final target = replyTarget;
      final albumId = files.length >= 2 ? _newUuidV4() : null;
      await Navigator.of(context).push<void>(
        MaterialPageRoute(
          builder: (_) => MediaAttachmentPickerScreen(
            files: files,
            onSend: (file) async {
              if (!mounted) return false;
              final formData = FormData.fromMap({
                if (target != null) 'replyToId': target.id,
                if (albumId != null) 'albumId': albumId,
                'file': await MultipartFile.fromFile(
                  file.path!,
                  filename: file.name,
                ),
              });
              final upload = await _chatService.sendFileDetailed(widget.chatroomId, formData);
              final sent = upload.result == FileSendResult.sent;
              if (sent) {
                clearSentReply(target);
                if (upload.message case final msg?) {
                  await onUploadedMessageSaved(msg);
                }
              }
              return sent;
            },
          ),
        ),
      );
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            ManualLocalizations.getTranslation(
              context,
              'errorHandlingMedia',
              args: {'error': error.toString()},
            ),
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _isUploading = false);
    }
  }

  Future<void> _pickGeneralFileAndUpload() async {
    if (_isUploading) return;
    setState(() => _isUploading = true);
    try {
      FilePickerResult? result = await FilePicker.platform.pickFiles(
        type: FileType.any,
      );
      if (result != null && result.files.single.path != null) {
        File file = File(result.files.single.path!);
        String fileName = result.files.single.name;
        debugPrint(
          'File picked: ${file.path}, Name: $fileName, Size: ${await file.length()}',
        );
        final target = replyTarget;
        FormData formData = FormData.fromMap({
          if (target != null) 'replyToId': target.id,
          'file': await MultipartFile.fromFile(file.path, filename: fileName),
        });
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              ManualLocalizations.getTranslation(
                context,
                'uploadingFile',
                args: {'fileName': fileName},
              ),
            ),
          ),
        );
        final upload = await _chatService.sendFileDetailed(widget.chatroomId, formData);
        final bool success = upload.result == FileSendResult.sent;
        if (success) {
          clearSentReply(target);
          if (upload.message case final msg?) {
            await onUploadedMessageSaved(msg);
          }
        }
        if (mounted) {
          ScaffoldMessenger.of(context).removeCurrentSnackBar();
          if (success) {
            debugPrint('File uploaded successfully: $fileName');
          } else {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  ManualLocalizations.getTranslation(
                    context,
                    'failedToUploadFile',
                    args: {'fileName': fileName},
                  ),
                ),
              ),
            );
          }
        }
      } else {
        debugPrint('File picking cancelled.');
      }
    } catch (e) {
      debugPrint('Error picking or uploading file: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).removeCurrentSnackBar();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error handling file: ${e.toString()}')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isUploading = false);
      }
    }
  }

  Future<void> _downloadFile(String? filePath, String? fileName) async {
    if (filePath == null || fileName == null) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('File path or name is missing.')),
      );
      return;
    }
    bool permissionGranted = false;
    final lcFileName = fileName.toLowerCase();
    final isImage =
        lcFileName.endsWith('.jpg') ||
        lcFileName.endsWith('.jpeg') ||
        lcFileName.endsWith('.png') ||
        lcFileName.endsWith('.gif') ||
        lcFileName.endsWith('.webp') ||
        lcFileName.endsWith('.bmp');
    final isVideo =
        lcFileName.endsWith('.mp4') ||
        lcFileName.endsWith('.mov') ||
        lcFileName.endsWith('.avi');
    if (Platform.isAndroid && (isImage || isVideo)) {
      final Permission requiredPermission =
          isImage ? Permission.photos : Permission.videos;
      debugPrint("Requesting permission: ${requiredPermission.toString()}");
      var status = await requiredPermission.request();
      debugPrint(
        "Permission status for ${requiredPermission.toString()}: $status",
      );
      if (status.isGranted || status.isLimited) {
        permissionGranted = true;
      } else {
        if (await requiredPermission.status.isDenied) {
          if (!mounted) return;
          final bool? confirmed = await showDialog<bool>(
            context: context,
            builder: (BuildContext context) {
              String permissionType = "storage";
              if (requiredPermission == Permission.photos) {
                permissionType = "photo library";
              } else if (requiredPermission == Permission.videos) {
                permissionType = "video library";
              }
              return AlertDialog(
                title: const Text('Permission Required'),
                content: Text(
                  'LidyTalk needs access to your $permissionType to save the downloaded file.',
                ),
                actions: <Widget>[
                  TextButton(
                    child: const Text('Cancel'),
                    onPressed: () => Navigator.of(context).pop(false),
                  ),
                  TextButton(
                    child: const Text('Allow'),
                    onPressed: () => Navigator.of(context).pop(true),
                  ),
                ],
              );
            },
          );
          if (confirmed == true) {
            status = await requiredPermission.request();
            if (status.isGranted || status.isLimited) permissionGranted = true;
          }
        }
        if (!permissionGranted) {
          if (!mounted) return;
          if (status.isPermanentlyDenied) {
            String permissionName = "Storage";
            if (requiredPermission == Permission.photos) {
              permissionName = "Photos";
            } else if (requiredPermission == Permission.videos) {
              permissionName = "Videos";
            }
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  '$permissionName permission denied. Please enable it in app settings.',
                ),
                action: SnackBarAction(
                  label: 'Settings',
                  onPressed: openAppSettings,
                ),
              ),
            );
          } else {
            String permissionName = "Storage";
            if (requiredPermission == Permission.photos) {
              permissionName = "Photos";
            } else if (requiredPermission == Permission.videos) {
              permissionName = "Videos";
            }
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  '$permissionName permission is required to save files.',
                ),
              ),
            );
          }
          return;
        }
      }
    } else {
      permissionGranted = true;
    }
    if (!permissionGranted) {
      debugPrint("Permission not granted, exiting download.");
      return;
    }
    Directory tempDir;
    String tempPath;
    try {
      tempDir = await getTemporaryDirectory();
      tempPath = p.join(tempDir.path, fileName);
    } catch (e) {
      debugPrint("Error getting temporary directory: $e");
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error preparing download: ${e.toString()}')),
      );
      return;
    }
    final String fullUrl = AppConfig.resolveUrl(filePath);
    debugPrint('Attempting to download $fullUrl to temporary path $tempPath');
    bool keepTempForExternalViewer = false;
    try {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Downloading $fileName...')));
      await _chatService.downloadFile(fullUrl, tempPath);
      debugPrint('File downloaded temporarily to $tempPath');
      bool? saveSuccess = false;
      String finalSaveLocationMessage = "Downloads folder";
      final lcFileName = fileName.toLowerCase();
      bool isImage =
          lcFileName.endsWith('.jpg') ||
          lcFileName.endsWith('.jpeg') ||
          lcFileName.endsWith('.png') ||
          lcFileName.endsWith('.gif') ||
          lcFileName.endsWith('.webp') ||
          lcFileName.endsWith('.bmp');
      bool isVideo =
          lcFileName.endsWith('.mp4') ||
          lcFileName.endsWith('.mov') ||
          lcFileName.endsWith('.avi');
      if (DevicePlatform.isDesktop) {
        final targetDir =
            await getDownloadsDirectory() ??
            await getApplicationDocumentsDirectory();
        var destPath = p.join(targetDir.path, fileName);
        if (await File(destPath).exists()) {
          final base = p.basenameWithoutExtension(fileName);
          final ext = p.extension(fileName);
          destPath = p.join(
            targetDir.path,
            '${base}_${DateTime.now().millisecondsSinceEpoch}$ext',
          );
        }
        await File(tempPath).copy(destPath);
        saveSuccess = true;
        finalSaveLocationMessage = 'Downloads (${p.basename(destPath)})';
      } else if (isImage || isVideo) {
        try {
          debugPrint(
            "Attempting to save file using ImageGallerySaverPlus: $tempPath",
          );
          final result = await ImageGallerySaverPlus.saveFile(
            tempPath,
            name: fileName,
          );
          debugPrint("ImageGallerySaverPlus result: $result");
          saveSuccess = result['isSuccess'] ?? false;
          if (saveSuccess == true) {
            final savedPath = result['filePath'];
            debugPrint(
              "File saved successfully by ImageGallerySaverPlus to: $savedPath",
            );
            finalSaveLocationMessage = Platform.isIOS ? "Photos" : "Gallery";
          } else {
            debugPrint("ImageGallerySaverPlus reported failure.");
            finalSaveLocationMessage = Platform.isIOS ? "Photos" : "Gallery";
          }
        } catch (e) {
          debugPrint("Error calling ImageGallerySaverPlus.saveFile: $e");
          saveSuccess = false;
          finalSaveLocationMessage = Platform.isIOS ? "Photos" : "Gallery";
        }
      } else {
        // For other file types, open with appropriate app
        try {
          final result = await OpenFile.open(tempPath);
          if (result.type == ResultType.done) {
            // Keep temp file so external QuickLook/document viewers can finish reading it.
            keepTempForExternalViewer = true;
            debugPrint("File opened successfully: $tempPath");
            if (mounted) {
              ScaffoldMessenger.of(context).removeCurrentSnackBar();
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text(
                    SystemMessageLabels.openedFileMessage(context, fileName),
                  ),
                ),
              );
            }
          } else {
            debugPrint("Failed to open file: ${result.message}");
            if (mounted) {
              ScaffoldMessenger.of(context).removeCurrentSnackBar();
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('Could not open $fileName: ${result.message}'),
                ),
              );
            }
          }
        } catch (e) {
          debugPrint("Error opening file: $e");
          if (mounted) {
            ScaffoldMessenger.of(context).removeCurrentSnackBar();
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('Error opening $fileName: $e')),
            );
          }
        }
        saveSuccess = null;
      }
      if (mounted && saveSuccess != null) {
        ScaffoldMessenger.of(context).removeCurrentSnackBar();
        if (saveSuccess == true) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                SystemMessageLabels.savedFileMessage(
                  context,
                  fileName,
                  finalSaveLocationMessage,
                ),
              ),
            ),
          );
          debugPrint('File saved successfully using GallerySaver.');
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                'Failed to save $fileName to $finalSaveLocationMessage.',
              ),
            ),
          );
          debugPrint('GallerySaver failed to save the file.');
        }
      }
    } on DioException catch (e) {
      debugPrint('Error downloading file to temporary path: ${e.message}');
      if (mounted) {
        ScaffoldMessenger.of(context).removeCurrentSnackBar();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'Download failed: ${e.response?.statusMessage ?? e.message}',
            ),
          ),
        );
      }
    } catch (e) {
      debugPrint('Error during download or saving process: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).removeCurrentSnackBar();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Operation failed: ${e.toString()}')),
        );
      }
    } finally {
      if (!keepTempForExternalViewer) {
        try {
          final tempFile = File(tempPath);
          if (await tempFile.exists()) {
            await tempFile.delete();
            debugPrint('Temporary file deleted: $tempPath');
          }
        } catch (e) {
          debugPrint('Error deleting temporary file: $e');
        }
      }
    }
  }

  void _scrollToBottom() {
    if (_openingChat || !_followIncoming) return;
    _followIncoming = false;
    final request = ++_scrollRequest;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted &&
          request == _scrollRequest &&
          _pendingNewMessages.isEmpty &&
          _scrollController.hasClients) {
        _jumpToLatest();
      }
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  void _handleComposerFocus() {
    if (!_messageFocusNode.hasFocus) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted &&
          _messageFocusNode.hasFocus &&
          !_openingChat &&
          _messages.isNotEmpty) {
        _jumpToLatest();
      }
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  void _jumpToLatest() {
    _scrollRequest++;
    setState(() {
      _focusedMessageId = null;
      _latestAnchorId = _messages.lastOrNull?.id;
      _pendingNewMessages.clear();
      _followIncoming = false;
    });
    if (_scrollController.hasClients) _scrollController.jumpTo(0);
  }

  Future<void> _initializeParticipantsMap() async {
    // First, initialize with any participants passed to the widget
    _currentParticipants = List.of(widget.participants);
    _participantsMap = {for (var p in _currentParticipants) p.userId: p.user};
    debugPrint("** ChatScreen: Initial participants map: $_participantsMap");
    debugPrint("** ChatScreen: Widget participants: ${widget.participants}");

    // If participants list is empty (e.g., when coming from a notification),
    // fetch the chatroom details to get the participants
    if (_participantsMap.isEmpty) {
      debugPrint(
        "** ChatScreen: Participants map is empty, fetching chatroom details for ${widget.chatroomId}",
      );
      try {
        // Make multiple attempts to fetch chatroom details if needed
        Chatroom? chatroom;
        int attempts = 0;
        const maxAttempts = 3;

        while (chatroom == null && attempts < maxAttempts) {
          attempts++;
          debugPrint(
            "** ChatScreen: Attempt $attempts to fetch chatroom details",
          );
          chatroom = await _chatService.getChatroomDetails(widget.chatroomId);

          if (chatroom == null && attempts < maxAttempts) {
            // Wait a bit before retrying
            await Future.delayed(Duration(milliseconds: 500 * attempts));
          }
        }

        debugPrint(
          "** ChatScreen: Received chatroom: ${chatroom != null ? 'not null' : 'null'} after $attempts attempts",
        );

        if (chatroom != null) {
          debugPrint(
            "** ChatScreen: Chatroom participants count: ${chatroom.participants.length}",
          );
          if (chatroom.participants.isNotEmpty) {
            if (mounted) {
              setState(() {
                _currentParticipants = List.of(chatroom!.participants);
                _participantsMap = {
                  for (var p in chatroom.participants) p.userId: p.user,
                };
              });
              debugPrint(
                "** ChatScreen: Updated participants map from API: $_participantsMap",
              );

              // Force a rebuild of the UI after a short delay to ensure the changes are applied
              if (mounted) {
                Future.delayed(Duration(milliseconds: 100), () {
                  if (mounted) {
                    setState(() {
                      // Just trigger a rebuild
                    });
                  }
                });
              }
            } else {
              debugPrint(
                "** ChatScreen: Widget not mounted, skipping setState",
              );
            }
          } else {
            debugPrint("** ChatScreen: Chatroom has no participants");
          }
        } else {
          debugPrint(
            "** ChatScreen: Failed to fetch chatroom details after $maxAttempts attempts",
          );
        }
      } catch (e) {
        debugPrint("** ChatScreen: Error fetching chatroom details: $e");
      }
    } else {
      debugPrint(
        "** ChatScreen: Initialized participants map: $_participantsMap",
      );
    }
  }

  // void _listenForReconnectingStatus() { // MOVED TO MIXIN
  //   _reconnectingSubscription = _socketService.reconnectingStatusStream.listen((
  //     isReconnecting,
  //   ) {
  //     if (mounted) {
  //       setState(() {
  //         _isReconnecting = isReconnecting;
  //       });
  //     }
  //   });
  // }

  // --- UI Related Logic --- (Keep these in ChatScreen)
  Future<void> _showLeaveConfirmationDialog() async {
    final localizations = AppLocalizations.of(context);

    return showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (BuildContext context) {
        return AlertDialog(
          title: Text(localizations?.leaveChatroom ?? 'Leave Chatroom'),
          content: SingleChildScrollView(
            child: ListBody(
              children: <Widget>[
                Text(
                  localizations?.leaveChatConfirmation ??
                      'Are you sure you want to leave this chatroom?',
                ),
                Text(
                  localizations?.leaveChatWarning ??
                      'You will not be able to rejoin unless invited again.',
                ),
              ],
            ),
          ),
          actions: <Widget>[
            TextButton(
              child: Text(localizations?.cancel ?? 'Cancel'),
              onPressed: () => Navigator.of(context).pop(),
            ),
            TextButton(
              child: Text(localizations?.leaveButton ?? 'Leave'),
              onPressed: () {
                Navigator.of(context).pop();
                _leaveChat();
              },
            ),
          ],
        );
      },
    );
  }

  Future<void> _leaveChat() async {
    final localizations = AppLocalizations.of(context);

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(localizations?.leavingChatroom ?? 'Leaving chatroom...'),
      ),
    );
    try {
      bool success = await _chatService.leaveChatroom(widget.chatroomId);
      if (mounted) {
        ScaffoldMessenger.of(context).removeCurrentSnackBar();
        if (success) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                localizations?.leftChatroomSuccess ??
                    'Successfully left the chatroom.',
              ),
            ),
          );
          if (widget.embedded) {
            widget.onRoomLeft?.call();
          } else {
            Navigator.of(context).pop(true); // Return true on successful leave
          }
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                localizations?.failedToLeaveChatroom ??
                    'Failed to leave chatroom.',
              ),
            ),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).removeCurrentSnackBar();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              localizations?.errorLeavingChatroom(e.toString()) ??
                  'Error leaving chatroom: ${e.toString()}',
            ),
          ),
        );
      }
    }
  }

  // --- Audio Recording Logic --- // MOVED TO MIXIN

  // --- Method to load current user's friends ---
  Future<void> _loadCurrentUserFriends() async {
    if (!mounted) return;
    try {
      _currentUserFriends = await AuthService().getFriends();
      if (mounted) {
        setState(() {});
      }
    } catch (e) {
      debugPrint("Error loading current user's friends: $e");
    }
  }
  // --- End method to load friends ---

  // --- Handle Avatar Tap ---
  void _handleAvatarTap(UserProfile participantProfile) async {
    if (participantProfile.id == _currentUserId) {
      debugPrint("Tapped own avatar. Ignoring.");
      return; // Don't show dialog for self
    }

    // Check if the tapped user is already a friend
    // Use linkedUserId if available, otherwise assume friend.id might match participantProfile.id (less common)
    final bool isFriend = _currentUserFriends.any(
      (friend) =>
          friend.linkedUserId == participantProfile.id ||
          (friend.linkedUserId == null &&
              friend.id == participantProfile.id), // Fallback check
    );
    debugPrint(
      "Avatar tapped: ${participantProfile.nickname} (ID: ${participantProfile.id}), Is Friend: $isFriend",
    );

    // Show dialog with profile info and potentially add friend button
    showDialog(
      context: context,
      builder: (BuildContext context) {
        // Construct the full image URL using the state's _authService instance
        final String? fullImageUrl =
            participantProfile.profileImageUrl != null &&
                participantProfile.profileImageUrl!.isNotEmpty
            ? AppConfig.resolveUrl(participantProfile.profileImageUrl!)
            : null;

        return AlertDialog(
          contentPadding: const EdgeInsets.all(16.0),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              FlatAvatar(
                radius: 40,
                backgroundImage: fullImageUrl != null
                    ? NetworkImage(fullImageUrl)
                    : null,
                child: fullImageUrl == null
                    ? const Icon(Icons.person, size: 40)
                    : null,
              ),
              const SizedBox(height: 16),
              SelectableText(
                participantProfile.nickname,
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 8),
              SelectableText(
                participantProfile.statusMessage ?? '',
                style: Theme.of(context).textTheme.bodySmall,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 16),
              if (participantProfile.id != _currentUserId) ...[
                TextButton.icon(
                  icon: const Icon(Icons.flag_outlined),
                  label: Text(safetyLabel(context, 'report')),
                  onPressed: () {
                    Navigator.pop(context);
                    reportUser(
                      this.context,
                      participantProfile.id,
                      roomId: widget.chatroomId,
                    );
                  },
                ),
                TextButton.icon(
                  icon: const Icon(Icons.block),
                  label: Text(safetyLabel(context, 'block')),
                  onPressed: () {
                    Navigator.pop(context);
                    blockUser(this.context, participantProfile.id);
                  },
                ),
              ],
              if (!isFriend)
                ElevatedButton.icon(
                  icon: const Icon(Icons.person_add_alt_1),
                  label: Text(AppLocalizations.of(context)!.addFriend),
                  onPressed: () {
                    Navigator.of(context).pop(); // Close dialog
                    _addFriend(participantProfile.id);
                  },
                ),
            ],
          ),
          actions: [
            TextButton(
              child: Text(AppLocalizations.of(context)!.done),
              onPressed: () => Navigator.of(context).pop(),
            ),
          ],
        );
      },
    );
  }

  // --- Add Friend Logic ---
  Future<void> _addFriend(String friendUserId) async {
    debugPrint("Attempting to add friend with ID: $friendUserId");
    try {
      // Use the state's _authService instance
      final Friend? addedFriend = await _authService.addFriendById(
        friendUserId,
      );
      if (addedFriend != null && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              AppLocalizations.of(context)!.friendAddedSuccessfully(
                addedFriend.linkedUserNickname ?? addedFriend.nickname,
              ),
            ),
          ),
        );
        // Refresh the friend list after adding
        _loadCurrentUserFriends();
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              AppLocalizations.of(context)!.failedToAddFriendAlreadyFriend,
            ),
          ),
        );
      }
    } catch (e) {
      debugPrint("Error adding friend: $e");
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              AppLocalizations.of(context)!.errorAddingFriend(e.toString()),
            ),
          ),
        );
      }
    }
  }

  Future<void> _exportConversation() async {
    if (_isExportingConversation) return;
    final l10n = AppLocalizations.of(context)!;
    final format = await showDialog<String>(
      context: context,
      builder: (c) => SimpleDialog(
        title: Text(chatActionLabel(c, 'export')),
        children: [
          SimpleDialogOption(
            onPressed: () => Navigator.pop(c, 'txt'),
            child: Text(l10n.exportTextOnly),
          ),
          SimpleDialogOption(
            onPressed: () => Navigator.pop(c, 'html'),
            child: Text(l10n.exportWithMedia),
          ),
        ],
      ),
    );
    if (format == null || !mounted) return;
    setState(() => _isExportingConversation = true);
    try {
      final bytes = await _chatService.exportConversation(widget.chatroomId, format: format);
      if (!mounted) return;
      final result = await FilePicker.platform.saveFile(
        dialogTitle: chatActionLabel(context, 'export'),
        fileName:
            'LidyTalk-${DateTime.now().toIso8601String().replaceAll(RegExp(r'[:.]'), '-')}.$format',
        type: FileType.custom,
        allowedExtensions: [format],
        bytes: bytes,
      );
      if (result != null && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(chatActionLabel(context, 'saved'))),
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(chatActionLabel(context, 'error'))),
        );
      }
    } finally {
      if (mounted) setState(() => _isExportingConversation = false);
    }
  }

  Future<void> _browseConversation(bool attachments) async {
    final cached = attachments ? <ChatMessage>[] : await _hiveService.getChatMessages(widget.chatroomId);
    if (!mounted) return;
    final message = await Navigator.push<ChatMessage>(
      context,
      MaterialPageRoute(
        builder: (_) => ConversationBrowserScreen(
          roomId: widget.chatroomId,
          attachments: attachments,
          cachedMessages: cached,
          onDownload: _downloadFile,
        ),
      ),
    );
    if (message != null && mounted) await _focusMessage(message.id);
  }

  late final StreamSubscription<String> _reactionEvents;
  late final StreamSubscription<bool> _reactionConnections;
  Map<String, ReactionSummary> _reactions = {};
  int _reactionRequest = 0;

  Future<void> _loadReactions() async {
    final request = ++_reactionRequest;
    try {
      final reactions = await _chatService.roomReactions(widget.chatroomId);
      if (mounted && request == _reactionRequest) setState(() => _reactions = reactions);
    } catch (error) {
      debugPrint('Reactions unavailable: ${error.runtimeType}');
    }
  }

  String _newUuidV4() {
    final rng = Random.secure();
    final bytes = List<int>.generate(16, (_) => rng.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    String hex(int b) => b.toRadixString(16).padLeft(2, '0');
    return '${hex(bytes[0])}${hex(bytes[1])}${hex(bytes[2])}${hex(bytes[3])}-'
        '${hex(bytes[4])}${hex(bytes[5])}-'
        '${hex(bytes[6])}${hex(bytes[7])}-'
        '${hex(bytes[8])}${hex(bytes[9])}-'
        '${bytes.sublist(10, 16).map(hex).join()}';
  }

  Future<void> _loadReadStatesAndPin() async {
    final results = await Future.wait([
      _chatService.getReadStates(widget.chatroomId),
      _chatService.getPinnedMessage(widget.chatroomId),
    ]);
    if (!mounted) return;
    final states = results[0] as Map<String, DateTime>;
    final pin = results[1];
    setState(() {
      if (states.isNotEmpty) {
        _participantReadStates = {
          for (final p in widget.participants)
            p.userId: states[p.userId] ??
                p.lastReadAt ??
                DateTime.fromMillisecondsSinceEpoch(0),
          ...states,
        };
      }
      _pinnedNotice = pin;
    });
  }

  void _scheduleMarkRead({DateTime? upTo}) {
    _markReadDebounce?.cancel();
    _markReadDebounce = Timer(const Duration(milliseconds: 350), () {
      if (!mounted) return;
      if (_socketService.isConnected) {
        _socketService.emitMarkRead(widget.chatroomId, upTo: upTo);
      } else {
        unawaited(_chatService.markRoomRead(widget.chatroomId, upTo: upTo));
      }
    });
  }

  void _onRemoteTyping(TypingEvent event) {
    if (!mounted) return;
    _typingExpiryTimers[event.userId]?.cancel();
    if (!event.isTyping) {
      setState(() => _typingUsers.remove(event.userId));
      return;
    }
    final name = event.nickname.isNotEmpty
        ? event.nickname
        : (_participantsMap[event.userId]?.nickname ?? AppLocalizations.of(context)!.unknown);
    setState(() => _typingUsers[event.userId] = name);
    _typingExpiryTimers[event.userId] = Timer(const Duration(seconds: 5), () {
      if (mounted) setState(() => _typingUsers.remove(event.userId));
    });
  }

  void _onComposerChanged() {
    final value = _messageController.value;
    final text = value.text;
    final hasText = text.trim().isNotEmpty;
    final now = DateTime.now();
    if (hasText) {
      if (!_localTypingActive ||
          _lastTypingSentAt == null ||
          now.difference(_lastTypingSentAt!) > const Duration(seconds: 2)) {
        _localTypingActive = true;
        _lastTypingSentAt = now;
        _socketService.emitTyping(widget.chatroomId, true);
      }
      _typingStopTimer?.cancel();
      _typingStopTimer = Timer(const Duration(seconds: 3), () {
        if (_localTypingActive) {
          _localTypingActive = false;
          _socketService.emitTyping(widget.chatroomId, false);
        }
      });
    } else if (_localTypingActive) {
      _localTypingActive = false;
      _typingStopTimer?.cancel();
      _socketService.emitTyping(widget.chatroomId, false);
    }

    final cursor = value.selection.baseOffset;
    if (cursor > 0 && cursor <= text.length) {
      final before = text.substring(0, cursor);
      final atIndex = before.lastIndexOf('@');
      if (atIndex >= 0 &&
          (atIndex == 0 || RegExp(r'\s').hasMatch(before[atIndex - 1]))) {
        final query = before.substring(atIndex + 1);
        if (!query.contains(RegExp(r'\s')) && query.length <= 24) {
          setState(() {
            _mentionQuery = query;
            _mentionTriggerIndex = atIndex;
          });
          return;
        }
      }
    }
    if (_mentionQuery != null) {
      setState(() {
        _mentionQuery = null;
        _mentionTriggerIndex = -1;
      });
    }
  }

  void _insertMention(UserProfile user) {
    final label = (user.nickname.isNotEmpty ? user.nickname : user.name ?? '').trim();
    if (label.isEmpty || _mentionTriggerIndex < 0) return;
    final value = _messageController.value;
    final text = value.text;
    final cursor = value.selection.baseOffset.clamp(0, text.length);
    final replacement = '@$label ';
    final updated = text.replaceRange(_mentionTriggerIndex, cursor, replacement);
    _pendingMentions[user.id] = label;
    _messageController.value = TextEditingValue(
      text: updated,
      selection: TextSelection.collapsed(
        offset: _mentionTriggerIndex + replacement.length,
      ),
    );
    setState(() {
      _mentionQuery = null;
      _mentionTriggerIndex = -1;
    });
    _messageFocusNode.requestFocus();
  }

  Future<void> _showForwardDialog(ChatMessage message) async {
    final rooms = await _chatService.getChatrooms();
    if (!mounted) return;
    final targets = rooms.where((r) => r.id != widget.chatroomId).toList();
    final selected = await showModalBottomSheet<Chatroom>(
      context: context,
      builder: (c) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              title: Text(
                FeatureLabels.text(c, 'forwardTo'),
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
            ),
            const Divider(height: 1),
            if (targets.isEmpty)
              Padding(
                padding: const EdgeInsets.all(24),
                child: Text(AppLocalizations.of(c)!.noChatsYet),
              )
            else
              Flexible(
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: targets.length,
                  itemBuilder: (_, i) {
                    final room = targets[i];
                    final title = chatRoomTitle(
                      participants: room.participants,
                      currentUserId: _currentUserId,
                      name: room.name,
                      languageCode: Localizations.localeOf(c).languageCode,
                    );
                    return ListTile(
                      title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
                      onTap: () => Navigator.pop(c, room),
                    );
                  },
                ),
              ),
          ],
        ),
      ),
    );
    if (selected == null || !mounted) return;
    try {
      await _chatService.forwardMessage(selected.id, widget.chatroomId, message.id);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(FeatureLabels.text(context, 'forwardedSuccess'))),
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(chatActionLabel(context, 'error'))),
        );
      }
    }
  }

  bool get _isPracticeBotRoom =>
      widget.participants.length == 2 &&
      widget.participants.any(
        (p) =>
            p.userId != _currentUserId &&
            (p.user.userId?.toLowerCase() == 'lidybot' ||
                p.user.email.toLowerCase() == 'lidybot@lidytalk.com'),
      );

  static const List<MapEntry<String, String>> _botLanguageOptions = [
    ...VoiceMessageLabels.speechLanguageOptions,
    MapEntry('pt-br', 'Português (Brasil)'),
  ];

  String _botLanguageDisplayLabel(BuildContext context, String? code, {bool compact = false}) {
    final normalized = code?.trim().toLowerCase();
    if (normalized == null || normalized.isEmpty || normalized == 'auto') {
      if (compact) {
        return Localizations.localeOf(context).languageCode == 'ko' ? '자동' : 'Auto';
      }
      return FeatureLabels.text(context, 'botLanguageAuto');
    }
    final lookupCode = normalized == 'fil' ? 'tl' : normalized;
    for (final entry in _botLanguageOptions) {
      if (entry.key == lookupCode) {
        return entry.value;
      }
    }
    return code!;
  }

  Future<void> _showBotLanguagePicker() async {
    final selected = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetCtx) {
        final current = _botLanguage?.trim().toLowerCase() ?? 'auto';
        return SafeArea(
          child: SizedBox(
            height: MediaQuery.of(sheetCtx).size.height * 0.72,
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 4, 20, 12),
                  child: Row(
                    children: [
                      const Icon(Icons.translate, size: 22),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          FeatureLabels.text(sheetCtx, 'botLanguageTitle'),
                          style: Theme.of(sheetCtx).textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const Divider(height: 1),
                Expanded(
                  child: ListView(
                    children: [
                      ListTile(
                        leading: const Icon(Icons.auto_awesome),
                        title: Text(FeatureLabels.text(sheetCtx, 'botLanguageAuto')),
                        trailing: (current == 'auto' || current.isEmpty)
                            ? Icon(Icons.check, color: Theme.of(sheetCtx).colorScheme.primary)
                            : null,
                        onTap: () => Navigator.pop(sheetCtx, 'auto'),
                      ),
                      const Divider(height: 1),
                      for (final entry in _botLanguageOptions)
                        ListTile(
                          title: Text(entry.value),
                          subtitle: Text(entry.key.toUpperCase()),
                          trailing: current == entry.key
                              ? Icon(Icons.check, color: Theme.of(sheetCtx).colorScheme.primary)
                              : null,
                          onTap: () => Navigator.pop(sheetCtx, entry.key),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
    if (selected == null || !mounted) return;
    final nextCode = selected == 'auto' ? null : selected;
    try {
      await _chatService.updateRoomSettings(widget.chatroomId, {
        'botLanguage': nextCode,
      });
      if (!mounted) return;
      setState(() => _botLanguage = nextCode);
      final label = _botLanguageDisplayLabel(context, nextCode);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            FeatureLabels.text(
              context,
              'botLanguageSaved',
              args: {'language': label},
            ),
          ),
          duration: const Duration(seconds: 2),
        ),
      );
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(chatActionLabel(context, 'error'))),
        );
      }
    }
  }

  Future<void> _showRenameDialog() async {
    final controller = TextEditingController(
      text: _roomNameOverride ?? widget.chatroomName,
    );
    final String? next;
    try {
      next = await showDialog<String>(
        context: context,
        builder: (c) => AlertDialog(
          title: Text(FeatureLabels.text(c, 'renameChatroom')),
          content: TextField(
            controller: controller,
            maxLength: 100,
            autofocus: true,
            decoration: InputDecoration(
              hintText: FeatureLabels.text(c, 'chatroomNameHint'),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c),
              child: Text(AppLocalizations.of(c)!.cancel),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(c, controller.text.trim()),
              child: Text(AppLocalizations.of(c)!.save),
            ),
          ],
        ),
      );
    } finally {
      WidgetsBinding.instance.addPostFrameCallback((_) => controller.dispose());
    }
    if (next == null || next.isEmpty || !mounted) return;
    try {
      final saved = await _chatService.renameRoom(widget.chatroomId, next);
      if (saved != null && mounted) {
        setState(() => _roomNameOverride = saved);
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(chatActionLabel(context, 'error'))),
        );
      }
    }
  }

  Future<void> _startDirectCall({required bool audioOnly}) async {
    final me = _currentUserId;
    final peer = _currentParticipants.where((p) => p.userId != me).firstOrNull;
    if (me == null || peer == null) return;
    if (!await VideoCallService().ensureCallPermissions(
      context,
      audioOnly: audioOnly,
    )) {
      return;
    }
    if (!mounted) return;
    final ids = [me, peer.userId]..sort();
    final roomName = 'call_${ids[0]}_${ids[1]}';
    final callService = VideoCallService();
    final invited = await callService.sendInvite(
      peer.userId,
      roomName,
      audioOnly: audioOnly,
    );
    if (!mounted) return;
    if (!invited) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(FeatureLabels.text(context, 'callInviteFailed'))),
      );
      return;
    }
    final token = await callService.getLiveKitToken(roomName, me);
    if (!mounted) return;
    if (token == null) {
      unawaited(callService.endCall(roomName, peerUserId: peer.userId));
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(FeatureLabels.text(context, 'callTokenFailed'))),
      );
      return;
    }
    Navigator.of(context, rootNavigator: true).push(
      MaterialPageRoute(
        settings: const RouteSettings(name: '/video_call'),
        builder: (_) => VideoCallScreen(
          roomName: roomName,
          participantIdentity: me,
          token: token,
          targetUserId: peer.userId,
          callerName: peer.user.nickname.isNotEmpty ? peer.user.nickname : peer.user.name,
          audioOnly: audioOnly,
        ),
      ),
    );
  }

  Future<void> _messageActions(ChatMessage message) async {
    final canModerate = message.senderId != null && message.senderId != _currentUserId;
    final canCopy = message.content.trim().isNotEmpty &&
        !{'image', 'video', 'file'}.contains(message.messageType?.toLowerCase());
    if (message.senderId == null) return;
    final translation = message.translationFor(
      _localeToTargetLang(Localizations.localeOf(context)),
    );
    final action = await showModalBottomSheet<String>(
      context: context,
      builder: (c) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              for (final emoji in const ['👍', '❤️', '😂'])
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: ChoiceChip(
                    label: Text(emoji),
                    selected: _reactions[message.id]?.mine == emoji,
                    onSelected: (selected) => Navigator.pop(c, selected ? emoji : 'clearReaction'),
                  ),
                ),
            ]),
            ListTile(
              leading: const Icon(Icons.reply),
              title: Text(AppLocalizations.of(c)!.replyAction),
              onTap: () => Navigator.pop(c, 'reply'),
            ),
            ListTile(
              leading: const Icon(Icons.forward_outlined),
              title: Text(FeatureLabels.text(c, 'forward')),
              onTap: () => Navigator.pop(c, 'forward'),
            ),
            ListTile(
              leading: Icon(
                _pinnedNotice?['id'] == message.id
                    ? Icons.push_pin
                    : Icons.push_pin_outlined,
              ),
              title: Text(
                FeatureLabels.text(
                  c,
                  _pinnedNotice?['id'] == message.id ? 'unpinNotice' : 'pinNotice',
                ),
              ),
              onTap: () => Navigator.pop(
                c,
                _pinnedNotice?['id'] == message.id ? 'unpin' : 'pin',
              ),
            ),
            if (canCopy)
              ListTile(
                leading: const Icon(Icons.copy_outlined),
                title: Text(MaterialLocalizations.of(c).copyButtonLabel),
                onTap: () => Navigator.pop(c, 'copy'),
              ),
            if (canCopy && translation != null)
              ListTile(
                leading: const Icon(Icons.translate),
                title: Text(AppLocalizations.of(c)!.copyOriginalAndTranslation),
                onTap: () => Navigator.pop(c, 'copyBoth'),
              ),
            if (message.senderId == _currentUserId && _messages.lastOrNull?.id == message.id)
              ListTile(
                leading: const Icon(Icons.delete_outline),
                title: Text(AppLocalizations.of(c)!.deleteForEveryone),
                onTap: () => Navigator.pop(c, 'delete'),
              ),
            if (canModerate) ...[
              ListTile(
                leading: const Icon(Icons.flag_outlined),
                title: Text(safetyLabel(c, 'report')),
                onTap: () => Navigator.pop(c, 'report'),
              ),
              ListTile(
                leading: const Icon(Icons.block),
                title: Text(safetyLabel(c, 'block')),
                onTap: () => Navigator.pop(c, 'block'),
              ),
            ],
          ],
        ),
      ),
    );
    if (!mounted) return;
    if (const {'👍', '❤️', '😂', 'clearReaction'}.contains(action)) {
      try {
        await _chatService.setReaction(widget.chatroomId, message.id, action == 'clearReaction' ? null : action);
        if (mounted) await _loadReactions();
      } catch (_) {
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(chatActionLabel(context, 'error'))));
      }
      return;
    }
    if (action == 'delete') {
      final l10n = AppLocalizations.of(context)!;
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: Text(l10n.deleteForEveryone),
          content: Text(l10n.deleteConfirmation),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, false), child: Text(l10n.cancel)),
            TextButton(onPressed: () => Navigator.pop(c, true), child: Text(l10n.delete)),
          ],
        ),
      );
      if (confirmed != true || !mounted) return;
      try {
        await _chatService.deleteLastMessage(widget.chatroomId, message.id);
      } catch (_) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(chatActionLabel(context, 'error'))));
          await loadInitialMessages();
        }
      }
      return;
    }
    if (action == 'reply') {
      setState(() => replyTarget = message);
      _saveDraft();
      if (!isRecording && recordingPath == null) _messageFocusNode.requestFocus();
      return;
    }
    if (action == 'forward') {
      await _showForwardDialog(message);
      return;
    }
    if (action == 'pin') {
      try {
        final pinned = await _chatService.pinMessage(widget.chatroomId, message.id);
        if (mounted) {
          setState(() {
            _pinnedNotice = pinned;
            _pinBannerDismissed = false;
          });
        }
      } catch (_) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(chatActionLabel(context, 'error'))),
          );
        }
      }
      return;
    }
    if (action == 'unpin') {
      try {
        await _chatService.unpinMessage(widget.chatroomId);
        if (mounted) setState(() => _pinnedNotice = null);
      } catch (_) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(chatActionLabel(context, 'error'))),
          );
        }
      }
      return;
    }
    if (action == 'copy') {
      await Clipboard.setData(ClipboardData(text: message.content));
      return;
    }
    if (action == 'copyBoth' && translation != null) {
      await Clipboard.setData(
        ClipboardData(text: '${message.content}\n\n$translation'),
      );
      return;
    }
    if (action == 'report') {
      await reportUser(
        context,
        message.senderId!,
        roomId: widget.chatroomId,
        messageId: message.id,
      );
      return;
    }
    if (action == 'block') {
      await blockUser(context, message.senderId!);
    }
  }
  // --- End Add Friend Logic ---

  Future<void> _handleRoomMenuAction(String result) async {
    final localizations = AppLocalizations.of(context);
    if (result == 'bot_language') {
      await _showBotLanguagePicker();
      return;
    }
    if (result == 'invite') {
      final messenger = ScaffoldMessenger.of(context);
      final res = await Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => InviteFriendsScreen(
            chatroomId: widget.chatroomId,
            participants: _currentParticipants,
          ),
        ),
      );
      if (res == true && mounted) {
        final details = await _chatService.getChatroomDetails(widget.chatroomId);
        if (mounted && details != null && details.participants.isNotEmpty) {
          setState(() {
            _currentParticipants = List.of(details.participants);
            _participantsMap = {
              for (final p in details.participants) p.userId: p.user,
            };
            for (final p in details.participants) {
              _participantReadStates.putIfAbsent(
                p.userId,
                () => p.lastReadAt ?? DateTime.fromMillisecondsSinceEpoch(0),
              );
            }
          });
        }
        _chatService.chatroomMembershipRevision.value++;
        if (!mounted) return;
        messenger.showSnackBar(
          SnackBar(
            content: Text(
              localizations?.returningFromInviteScreen ??
                  'Returning from invite screen.',
            ),
            duration: const Duration(seconds: 2),
          ),
        );
      }
      return;
    }
    if (result == 'auto_translate') {
      SubscriptionProvider? sub;
      try {
        sub = context.read<SubscriptionProvider>();
      } catch (_) {}
      if (sub != null) {
        if (!sub.isPro) {
          await ProUpgradeSheet.show(context);
        } else {
          await sub.setAutoTranslate(!sub.autoTranslateEnabled);
        }
        if (mounted && sub.autoTranslateActive) {
          _autoTranslatedAttemptedIds.clear();
          _scheduleAutoTranslations(_messages);
        }
      }
      return;
    }
    if (result == 'rename') _showRenameDialog();
    if (result == 'export') _exportConversation();
    if (result == 'search') _browseConversation(false);
    if (result == 'attachments') _browseConversation(true);
    if (result == 'leave') _showLeaveConfirmationDialog();
  }

  @override
  Widget build(BuildContext context) {
    final translationTarget = _localeToTargetLang(
      Localizations.localeOf(context),
    );
    final localizations = AppLocalizations.of(context);
    Widget appBarTitle = Text(
      chatRoomTitle(
        participants: _currentParticipants,
        currentUserId: _currentUserId,
        name: _roomNameOverride ?? widget.chatroomName,
        languageCode: Localizations.localeOf(context).languageCode,
      ),
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
    );
    final isOneToOne = _currentParticipants.length == 2;
    List<Widget> appBarActions = [
      if (_isExportingConversation)
        Padding(
          padding: const EdgeInsets.all(14),
          child: SizedBox(
            width: 20,
            height: 20,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              semanticsLabel: chatActionLabel(context, 'exporting'),
            ),
          ),
        ),
      if (_isPracticeBotRoom)
        Padding(
          padding: const EdgeInsets.only(right: 4),
          child: TextButton.icon(
            onPressed: _showBotLanguagePicker,
            icon: const Icon(Icons.language, size: 18),
            label: Text(
              _botLanguageDisplayLabel(context, _botLanguage, compact: true),
              overflow: TextOverflow.ellipsis,
            ),
            style: TextButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              visualDensity: VisualDensity.compact,
            ),
          ),
        ),
      if (isOneToOne && !_isPracticeBotRoom) ...[
        IconButton(
          icon: const Icon(Icons.call_outlined),
          tooltip: FeatureLabels.text(context, 'voiceCall'),
          onPressed: () => _startDirectCall(audioOnly: true),
        ),
        IconButton(
          icon: const Icon(Icons.videocam_outlined),
          tooltip: localizations?.videoCall ?? 'Video Call',
          onPressed: () => _startDirectCall(audioOnly: false),
        ),
      ],
      PopupMenuButton<String>(
        onSelected: _handleRoomMenuAction,
        itemBuilder: (BuildContext context) {
          SubscriptionProvider? sub;
          try {
            sub = context.read<SubscriptionProvider>();
          } catch (_) {}
          return <PopupMenuItem<String>>[
            if (_isPracticeBotRoom)
              PopupMenuItem(
                value: 'bot_language',
                child: Row(
                  children: [
                    const Icon(Icons.language, size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(FeatureLabels.text(context, 'botLanguageTitle')),
                    ),
                    Text(
                      _botLanguageDisplayLabel(context, _botLanguage, compact: true),
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
            PopupMenuItem(
              value: 'auto_translate',
              child: Row(
                children: [
                  Icon(
                    sub?.autoTranslateActive == true
                        ? Icons.auto_awesome
                        : Icons.auto_awesome_outlined,
                    size: 18,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      SubscriptionLabels.text(context, 'proAutoTranslateTitle'),
                    ),
                  ),
                  if (sub?.autoTranslateActive == true)
                    const Icon(Icons.check, size: 16),
                ],
              ),
            ),
            PopupMenuItem(
              value: 'invite',
              child: Text(localizations?.inviteFriends ?? 'Invite Friends'),
            ),
          if (!isOneToOne)
            PopupMenuItem(
              value: 'rename',
              child: Text(FeatureLabels.text(context, 'renameChatroom')),
            ),
          PopupMenuItem(
            value: 'export',
            enabled: !_isExportingConversation,
            child: Text(
              chatActionLabel(
                context,
                _isExportingConversation ? 'exporting' : 'export',
              ),
            ),
          ),
          PopupMenuItem(
            value: 'search',
            child: Text(safetyLabel(context, 'search')),
          ),
          PopupMenuItem(
            value: 'attachments',
            child: Text(safetyLabel(context, 'attachments')),
          ),
          PopupMenuItem<String>(
            value: 'leave',
            child: Text(localizations?.leaveChat ?? 'Leave Chat'),
          ),
        ];
        },
        icon: const Icon(Icons.more_vert),
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: !widget.embedded,
        title: appBarTitle,
        bottom:
            isReconnecting // Use mixin property
            ? PreferredSize(
                preferredSize: const Size.fromHeight(4.0),
                child: LinearProgressIndicator(
                  backgroundColor: Theme.of(context).colorScheme.primaryContainer,
                  valueColor: AlwaysStoppedAnimation<Color>(
                    Theme.of(context).colorScheme.primary,
                  ),
                ),
              )
            : null,
        actions: appBarActions,
      ),
      body: SafeArea(
        child: Column(
          children: [
            if (!widget.embedded) const TopBannerAd(),
            if (_pinnedNotice != null && !_pinBannerDismissed)
                    Material(
                      color: Theme.of(context).colorScheme.surfaceContainerHighest,
                      child: ListTile(
                        dense: true,
                        leading: const Icon(Icons.campaign_outlined, size: 20),
                        title: Text(
                          FeatureLabels.text(context, 'noticeLabel'),
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
                        ),
                        subtitle: Text(
                          (_pinnedNotice!['content']?.toString().isNotEmpty == true
                                  ? _pinnedNotice!['content']?.toString()
                                  : _pinnedNotice!['fileName']?.toString()) ??
                              '',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        onTap: () => _focusMessage(_pinnedNotice!['id']?.toString()),
                        trailing: IconButton(
                          icon: const Icon(Icons.close, size: 18),
                          onPressed: () => setState(() => _pinBannerDismissed = true),
                        ),
                      ),
                    ),
                  Expanded(
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        NotificationListener<ScrollNotification>(
                          onNotification: (notification) {
                            if (notification is ScrollUpdateNotification &&
                                notification.dragDetails != null) {
                              _followIncoming = false;
                              _scrollRequest++;
                            }
                            return false;
                          },
                          child: MessageListView(
                            key: ValueKey((
                              _focusedMessageId,
                              _unreadDividerMessageId,
                              _latestAnchorId,
                            )),
                            unreadDividerMessageId: _unreadDividerMessageId,
                            latestAnchorId: _latestAnchorId,
                            focusedMessageId: _focusedMessageId,
                            unreadMessageIds: context
                                .select<NotificationProvider, Set<String>>(
                                  (provider) => provider.unreadMessagesInRoom(
                                    widget.chatroomId,
                                  ),
                                ),
                            onMessageVisible: _markVisibleMessageAsRead,
                            pendingMessageIds: _pendingNewMessages,
                            messages: _messages,
                            scrollController: _scrollController,
                            currentUserId: _currentUserId,
                            isLoading: _isLoading || _openingChat,
                            participantsMap: _participantsMap,
                            onPlayAudio: playAudio, // Use mixin method
                            onPauseAudio: pauseAudio, // Use mixin method
                            onResumeAudio: resumeAudio, // Use mixin method
                            audioPositionListenable: audioPositionNotifier,
                            audioDurationListenable: audioDurationNotifier,
                            audioSpeedListenable: audioSpeedNotifier,
                            onSeekAudio: seekAudio,
                            onSkipAudio: skipAudio,
                            onStopAudio: stopAudio,
                            onCycleAudioSpeed: cycleAudioSpeed,
                            onDownloadFile: _downloadFile,
                            playingMessageId:
                                playingMessageId, // Use mixin property
                            playerState: playerState, // Use mixin property
                            translations: {
                              for (final message in _messages)
                                if (message.translationFor(translationTarget)
                                    case final String translation)
                                  message.id: translation,
                            },
                            translatingIds: _translatingIds,
                            onTranslatePressed: _onTranslatePressed,
                            onAvatarTap: _handleAvatarTap,
                            reactionCounts: _reactions.map((id, value) => MapEntry(id, value.counts)),
                            participantReadStates: _participantReadStates,
                            onMessageLongPress: _messageActions,
                            onSwipeReply: (message) {
                              setState(() => replyTarget = message);
                              _saveDraft();
                              if (!isRecording && recordingPath == null) {
                                _messageFocusNode.requestFocus();
                              }
                            },
                            onReplyTap: _focusMessage,
                          ),
                        ),
                        if (_pendingNewMessages.isNotEmpty)
                          Positioned(
                            bottom: 8,
                            left: 0,
                            right: 0,
                            child: Center(
                              child: FilledButton.icon(
                                onPressed: _jumpToLatest,
                                icon: const Icon(Icons.arrow_downward),
                                label: Text(
                                  ChatLabels.newMessages(
                                    context,
                                    _pendingNewMessages.length,
                                  ),
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                  if (_typingUsers.isNotEmpty)
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                      child: Text(
                        FeatureLabels.text(
                          context,
                          'typingSomeone',
                          args: {'name': _typingUsers.values.join(', ')},
                        ),
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: Theme.of(context).colorScheme.primary,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  if (_mentionQuery != null) ...[
                    Builder(
                      builder: (context) {
                        final q = _mentionQuery!.toLowerCase();
                        final candidates = widget.participants
                            .where((p) => p.userId != _currentUserId)
                            .map((p) => p.user)
                            .where((u) {
                              final label =
                                  (u.nickname.isNotEmpty ? u.nickname : u.name ?? '')
                                      .toLowerCase();
                              return label.isNotEmpty && (q.isEmpty || label.contains(q));
                            })
                            .take(5)
                            .toList();
                        if (candidates.isEmpty) return const SizedBox.shrink();
                        return Material(
                          elevation: 2,
                          color: Theme.of(context).colorScheme.surfaceContainerHigh,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              for (final candidate in candidates)
                                ListTile(
                                  dense: true,
                                  leading: const Icon(Icons.alternate_email, size: 18),
                                  title: Text(
                                    candidate.nickname.isNotEmpty
                                        ? candidate.nickname
                                        : (candidate.name ?? ''),
                                  ),
                                  onTap: () => _insertMention(candidate),
                                ),
                            ],
                          ),
                        );
                      },
                    ),
                  ],
                  if (replyTarget case final target?)
                    ListTile(
                      dense: true,
                      leading: const Icon(Icons.reply),
                      title: Text(target.senderName ?? _participantsMap[target.senderId]?.nickname ?? AppLocalizations.of(context)!.unknown),
                      subtitle: Text(target.content.isNotEmpty ? target.content : target.fileName ?? '',
                          maxLines: 1, overflow: TextOverflow.ellipsis),
                      trailing: IconButton(
                        tooltip: MaterialLocalizations.of(context).cancelButtonLabel,
                        icon: const Icon(Icons.close),
                        onPressed: () {
                          setState(() => replyTarget = null);
                          _saveDraft();
                        },
                      ),
                    ),
                  MessageInputArea(
                    draftTranscript: draftTranscript,
                    transcribingDraft: transcribingDraft,
                    speechLanguage: speechLanguage,
                    onSpeechLanguageChanged: (language) {
                      cancelAutoSendTimer();
                      setState(() => speechLanguage = language);
                      if (hasRecording) refreshDraftTranscript();
                    },
                    autoSendSecondsRemaining: autoSendSecondsRemaining,
                    messageController: _messageController,
                    messageFocusNode: _messageFocusNode,
                    isSending: _isSending,
                    isUploading: _isUploading, // Keep for general file uploads
                    isRecording: isRecording, // Use mixin property
                    onSendMessage: _sendMessage,
                    onPickFile:
                        _pickAndUploadFile, // Keep for general file uploads
                    onStartRecording: startRecording, // Use mixin method
                    onStopRecording: stopRecording,
                    onFinishRecording: finishRecording,
                    onPreviewRecording: previewRecording,
                    onRecordAgain: recordAgain,
                    isPreviewingRecording: isPreviewingRecording,
                    recordingSendFailed: recordingSendFailed,
                    onCancelRecording: cancelRecording,
                    recordingSeconds: recordingSeconds,
                    recordingLevels: List.unmodifiable(recordingLevels),
                    hasRecording: hasRecording,
                    isRecordingBusy: isRecordingBusy || isUploadingAudio,
                  ),
          ],
        ),
      ),
    );
  }
}
