import 'dart:async';
// Removed rxdart import
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/hive_service.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart'; // Import WidgetsBindingObserver
import 'package:socket_io_client/socket_io_client.dart' as io;

typedef TypingEvent = ({String roomId, String userId, String nickname, bool isTyping});
typedef ReadReceiptEvent = ({String roomId, String userId, DateTime lastReadAt});
typedef RoomRenamedEvent = ({String roomId, String name});
typedef RoomPinChangedEvent = ({String roomId, Map<String, dynamic>? pinnedMessage});

// Add WidgetsBindingObserver implementation
class SocketService with WidgetsBindingObserver {
  static final SocketService _instance = SocketService._internal();
  factory SocketService() {
    return _instance;
  }

  SocketService._internal() {
    // Observer is added in initSocket now
  }

  io.Socket? socket;
  bool _observerAdded = false; // Flag to track if observer is added
  bool _isInBackground = false;
  // StreamController를 final에서 일반 변수로 변경
  StreamController<bool> _connectionStatusController =
      StreamController<bool>.broadcast();
  StreamController<bool> _reconnectingStatusController =
      StreamController<bool>.broadcast();
  StreamController<ChatMessage> _messageController =
      StreamController<ChatMessage>.broadcast();
  StreamController<String> reactionChanges = StreamController<String>.broadcast();
  StreamController<TypingEvent> _typingController =
      StreamController<TypingEvent>.broadcast();
  StreamController<ReadReceiptEvent> _readReceiptController =
      StreamController<ReadReceiptEvent>.broadcast();
  StreamController<RoomRenamedEvent> _roomRenamedController =
      StreamController<RoomRenamedEvent>.broadcast();
  StreamController<RoomPinChangedEvent> _roomPinChangedController =
      StreamController<RoomPinChangedEvent>.broadcast();
  StreamController<String> _sessionRevokedController =
      StreamController<String>.broadcast();
  StreamController<Map<String, dynamic>> _callEventController =
      StreamController<Map<String, dynamic>>.broadcast();
  StreamController<Map<String, dynamic>> _friendJoinedController =
      StreamController<Map<String, dynamic>>.broadcast();
  StreamController<Map<String, dynamic>> _referralRewardController =
      StreamController<Map<String, dynamic>>.broadcast();
  final HiveService _hiveService = HiveService();
  bool _isConnected = false;
  bool _isReconnecting = false;
  bool _intentionalDisconnect = false;
  bool _sessionRevoked = false;
  Timer? _reconnectingTimer;
  Timer? _reconnectTimer;
  int _reconnectAttempts = 0;
  int _socketGeneration = 0;
  Future<bool>? _initFuture;
  Completer<bool>? _pendingConnectCompleter;
  final Set<String> _processedMessageIds = <String>{};
  final Set<String> _activeRoomIds = <String>{}; // Track joined rooms
  bool _isInitialized = false; // Add initialization flag

  // 연결 상태 확인
  bool get isConnected => _isConnected && socket != null && socket!.connected;
  bool get isInBackground => _isInBackground;
  bool get isIntentionalDisconnect => _intentionalDisconnect;

  Set<String> get activeRoomIds => _activeRoomIds; // Getter for active rooms

  Stream<bool> get connectionStatusStream => _connectionStatusController.stream;
  Stream<bool> get reconnectingStatusStream =>
      _reconnectingStatusController.stream;
  Stream<ChatMessage> get messageStream => _messageController.stream;
  Stream<TypingEvent> get typingStream => _typingController.stream;
  Stream<ReadReceiptEvent> get readReceiptStream => _readReceiptController.stream;
  Stream<RoomRenamedEvent> get roomRenamedStream => _roomRenamedController.stream;
  Stream<RoomPinChangedEvent> get roomPinChangedStream => _roomPinChangedController.stream;
  Stream<String> get sessionRevokedStream => _sessionRevokedController.stream;
  Stream<Map<String, dynamic>> get callEventStream => _callEventController.stream;
  Stream<Map<String, dynamic>> get friendJoinedStream =>
      _friendJoinedController.stream;
  Stream<Map<String, dynamic>> get referralRewardStream =>
      _referralRewardController.stream;

  Future<bool> initSocket() {
    if (!_observerAdded) {
      WidgetsBinding.instance.addObserver(this);
      _observerAdded = true;
    }
    final lifecycleState = WidgetsBinding.instance.lifecycleState;
    if (lifecycleState != null) {
      _isInBackground = lifecycleState == AppLifecycleState.paused;
    }
    if (_isInBackground) return Future.value(false);

    if (_isInitialized && socket != null && socket!.connected) {
      if (kDebugMode) {
        print('** SocketService: 소켓이 이미 초기화되고 연결되어 있습니다.');
      }
      _isConnected = true;
      _intentionalDisconnect = false;
      _cancelReconnectTimer();
      return Future.value(true);
    }

    if (_initFuture != null) {
      return _initFuture!;
    }

    final future = _connectOrInit().whenComplete(() {
      _initFuture = null;
    });
    _initFuture = future;
    return future;
  }

  Future<bool> _connectOrInit() async {
    // 닫힌 스트림 컨트롤러를 재생성
    resetStreamControllers();
    _intentionalDisconnect = false;
    _sessionRevoked = false;
    _cancelReconnectTimer();

    try {
      final token = await AuthService().getToken();
      if (token == null) {
        if (kDebugMode) {
          print('** SocketService: 소켓 연결을 위한 토큰이 없습니다.');
        }
        _disposeCurrentSocket();
        return false;
      }
      if (_isInBackground || _intentionalDisconnect) {
        return false;
      }

      // Always dispose any previously disconnected socket before creating a new
      // connection so stale engine/transport state after a server restart never
      // stalls reconnect attempts.
      _disposeCurrentSocket();
      _isInitialized = true;
      final int generation = ++_socketGeneration;

      if (kDebugMode) {
        print('** SocketService: 소켓 초기화 시작...');
      }

      // Use WebSocket directly with auto-connect and built-in reconnection disabled
      // so SocketService owns one unified, token-refreshing reconnect loop.
      socket = io.io(
        AppConfig.socketUrl,
        io.OptionBuilder()
            .setTransports(['websocket'])
            .setExtraHeaders({'Authorization': 'Bearer $token'})
            .setAuth({'token': token})
            .enableForceNew()
            .disableAutoConnect()
            .disableReconnection()
            .setTimeout(10000) // 10초 타임아웃 설정
            .build(),
      );

      _attachSocketListeners(generation);
      return await _awaitSocketConnect();
    } catch (e) {
      if (kDebugMode) {
        print('** SocketService: 소켓 초기화 오류: $e');
      }
      _isInitialized = false;
      _completePendingConnect(false);
      return false;
    }
  }

  Future<bool> _awaitSocketConnect() async {
    if (socket == null) return false;
    if (socket!.connected) {
      _isConnected = true;
      return true;
    }

    _completePendingConnect(false);
    final completer = Completer<bool>();
    _pendingConnectCompleter = completer;

    final timer = Timer(const Duration(seconds: 12), () {
      if (!completer.isCompleted) {
        if (kDebugMode) {
          print('** SocketService: 소켓 연결 타임아웃');
        }
        completer.complete(false);
      }
    });

    if (kDebugMode) {
      print('** SocketService: socket.connect() 호출 중...');
    }
    socket!.connect();
    if (kDebugMode) {
      print('** SocketService: socket.connect() 호출됨, 연결 대기 중...');
    }

    final bool connectionResult = await completer.future;
    timer.cancel();
    if (identical(_pendingConnectCompleter, completer)) {
      _pendingConnectCompleter = null;
    }

    if (kDebugMode) {
      print('** SocketService: 소켓 연결 결과: $connectionResult');
    }

    if (!connectionResult &&
        !_isInBackground &&
        !_intentionalDisconnect &&
        !_sessionRevoked) {
      _disposeCurrentSocket();
      _scheduleReconnect();
    }
    return connectionResult;
  }

  void _completePendingConnect(bool result) {
    final completer = _pendingConnectCompleter;
    if (completer != null && !completer.isCompleted) {
      completer.complete(result);
    }
    if (completer != null) {
      _pendingConnectCompleter = null;
    }
  }

  void _disposeCurrentSocket() {
    _socketGeneration++;
    final oldSocket = socket;
    socket = null;
    _isInitialized = false;
    _isConnected = false;
    if (oldSocket != null) {
      try {
        // Clear listeners before dispose() so tearing down an old socket does not
        // fire stale onDisconnect events into the connection status stream.
        oldSocket.clearListeners();
        oldSocket.dispose();
      } catch (_) {}
    }
  }

  void _attachSocketListeners(int generation) {
      // Set up socket event listeners
      socket!.onConnect((_) {
        if (generation != _socketGeneration) return;
        final currentTransport = socket?.io.engine?.transport?.name;
        if (kDebugMode) {
          print('** SocketService: 소켓 연결 성공 (Transport: $currentTransport)');
        }
        _isConnected = true;
        _isReconnecting = false;
        _intentionalDisconnect = false;
        _reconnectAttempts = 0;
        _cancelReconnectTimer();
        _reconnectingTimer?.cancel();
        _emitReconnecting(false);

        // Re-join rooms upon reconnection
        if (_activeRoomIds.isNotEmpty) {
          if (kDebugMode) {
            print('** SocketService: 기존 참여 중이던 방들에 재입장 시도: $_activeRoomIds');
          }
          for (var roomId in _activeRoomIds) {
            socket!.emit('joinRoom', {'roomId': roomId});
          }
        }

        if (!_connectionStatusController.isClosed) {
          _connectionStatusController.add(true);
        }

        _completePendingConnect(true);
      });

      socket!.onDisconnect((reason) {
        if (generation != _socketGeneration) return;
        if (kDebugMode) {
          print('** SocketService: 소켓 연결 해제됨 ($reason)');
        }
        final wasConnected = _isConnected;
        _isConnected = false;
        if (wasConnected && !_connectionStatusController.isClosed) {
          _connectionStatusController.add(false);
        }

        _completePendingConnect(false);

        if (!_intentionalDisconnect &&
            !_isInBackground &&
            !_sessionRevoked &&
            reason != 'io client disconnect') {
          _scheduleReconnect(immediateFirstAttempt: true);
        }
      });

      socket!.onConnectError((error) {
        if (generation != _socketGeneration) return;
        if (kDebugMode) {
          print('** SocketService: 소켓 연결 오류: $error');
        }
        final wasConnected = _isConnected;
        _isConnected = false;
        if (wasConnected && !_connectionStatusController.isClosed) {
          _connectionStatusController.add(false);
        }

        if (error != null && error.toString().contains('SESSION_REPLACED')) {
          _sessionRevoked = true;
          _cancelReconnectTimer();
          _emitReconnecting(false);
          if (!_sessionRevokedController.isClosed) {
            _sessionRevokedController.add('SESSION_REPLACED');
          }
          _completePendingConnect(false);
          return;
        }

        _completePendingConnect(false);
        if (_initFuture == null &&
            !_isInBackground &&
            !_intentionalDisconnect &&
            !_sessionRevoked) {
          _scheduleReconnect();
        }
      });

      socket!.onError((error) {
        if (generation != _socketGeneration) return;
        if (kDebugMode) {
          print('** SocketService: 소켓 오류: $error');
        }
        final wasConnected = _isConnected;
        _isConnected = false;
        if (wasConnected && !_connectionStatusController.isClosed) {
          _connectionStatusController.add(false);
        }

        if (error != null && error.toString().contains('SESSION_REPLACED')) {
          _sessionRevoked = true;
          _cancelReconnectTimer();
          _emitReconnecting(false);
          if (!_sessionRevokedController.isClosed) {
            _sessionRevokedController.add('SESSION_REPLACED');
          }
          _completePendingConnect(false);
          return;
        }

        _completePendingConnect(false);
        if (_initFuture == null &&
            !_isInBackground &&
            !_intentionalDisconnect &&
            !_sessionRevoked) {
          _scheduleReconnect();
        }
      });

      // Set up message listener
      socket!.on('auth_error', (data) {
        if (generation != _socketGeneration) return;
        _isConnected = false;
        _cancelReconnectTimer();
        _completePendingConnect(false);
        unawaited(() async {
          final fresh = await AuthService().refreshToken();
          if (generation != _socketGeneration) return;
          if (fresh != null && fresh.isNotEmpty) {
            updateAuthToken(fresh);
          } else {
            _emitReconnecting(false);
          }
        }());
      });
      socket!.on('sessionRevoked', (data) {
        if (generation != _socketGeneration) return;
        final reason = (data is Map ? data['reason'] : null)?.toString() ?? 'DUPLICATE_DEVICE_LOGIN';
        if (kDebugMode) {
          print('** SocketService: sessionRevoked 수신 ($reason)');
        }
        _sessionRevoked = true;
        _cancelReconnectTimer();
        _emitReconnecting(false);
        if (!_sessionRevokedController.isClosed) {
          _sessionRevokedController.add(reason);
        }
      });
      socket!.on('reactionsChanged', (data) {
        if (generation != _socketGeneration) return;
        if (data is Map && data['roomId'] is String && !reactionChanges.isClosed) {
          reactionChanges.add(data['roomId']);
        }
      });
      socket!.on('messageDeleted', (data) async {
        if (generation != _socketGeneration) return;
        if (data is Map && data['roomId'] is String && data['messageId'] is String) {
          await HiveService().removeChatMessages(data['roomId'], [data['messageId'] as String]);
        }
      });
      socket!.on('userTyping', (data) {
        if (generation != _socketGeneration) return;
        if (data is Map &&
            data['roomId'] is String &&
            data['userId'] is String &&
            !_typingController.isClosed) {
          _typingController.add((
            roomId: data['roomId'] as String,
            userId: data['userId'] as String,
            nickname: (data['nickname'] ?? '').toString(),
            isTyping: data['isTyping'] == true,
          ));
        }
      });
      socket!.on('readReceipt', (data) {
        if (generation != _socketGeneration) return;
        if (data is Map &&
            data['roomId'] is String &&
            data['userId'] is String &&
            data['lastReadAt'] is String &&
            !_readReceiptController.isClosed) {
          final parsed = DateTime.tryParse(data['lastReadAt'] as String);
          if (parsed != null) {
            _readReceiptController.add((
              roomId: data['roomId'] as String,
              userId: data['userId'] as String,
              lastReadAt: parsed,
            ));
          }
        }
      });
      socket!.on('roomRenamed', (data) {
        if (generation != _socketGeneration) return;
        if (data is Map &&
            data['roomId'] is String &&
            data['name'] is String &&
            !_roomRenamedController.isClosed) {
          _roomRenamedController.add((
            roomId: data['roomId'] as String,
            name: data['name'] as String,
          ));
        }
      });
      socket!.on('roomPinChanged', (data) {
        if (generation != _socketGeneration) return;
        if (data is Map &&
            data['roomId'] is String &&
            !_roomPinChangedController.isClosed) {
          final raw = data['pinnedMessage'];
          _roomPinChangedController.add((
            roomId: data['roomId'] as String,
            pinnedMessage: raw is Map ? Map<String, dynamic>.from(raw) : null,
          ));
        }
      });
      socket!.on('friendJoined', (data) {
        if (generation != _socketGeneration) return;
        if (data is Map && !_friendJoinedController.isClosed) {
          _friendJoinedController.add(Map<String, dynamic>.from(data));
        }
      });
      socket!.on('referralRewardGranted', (data) {
        if (generation != _socketGeneration) return;
        if (data is Map && !_referralRewardController.isClosed) {
          _referralRewardController.add(Map<String, dynamic>.from(data));
        }
      });
      for (final callEvent in const [
        'video_call_invite',
        'video_call_accept',
        'video_call_declined',
        'video_call_end',
      ]) {
        socket!.on(callEvent, (data) {
          if (generation != _socketGeneration) return;
          if (data is Map && !_callEventController.isClosed) {
            final payload = Map<String, dynamic>.from(data);
            payload['type'] ??= callEvent;
            _callEventController.add(payload);
          }
        });
      }
      socket!.on('receiveMessage', (data) {
        if (kDebugMode) {
          print(
            '** SocketService: \'receiveMessage\' 이벤트 수신 (${DateTime.now().toIso8601String()}), 데이터: $data',
          );
        }

        dynamic messageData = data;
        Function? ack;
        if (data is List && data.isNotEmpty) {
          messageData = data[0];
          if (data.length > 1 && data[1] is Function) {
            ack = data[1];
          }
        }

        try {
          final message = ChatMessage.fromJson(messageData);

          if (!_messageController.isClosed &&
              _processedMessageIds.add(message.id)) {
            if (_processedMessageIds.length > 512) {
              _processedMessageIds.remove(_processedMessageIds.first);
            }
            _hiveService.addChatMessage(message.chatroomId, message);
            _messageController.add(message);
          }

          if (ack != null) {
            if (kDebugMode) {
              print('** SocketService: 메시지 ID ${message.id}에 대한 ACK 전송');
            }
            ack(null);
          }
        } catch (e) {
          if (kDebugMode) {
            print('메시지 데이터 파싱 오류 $messageData: $e');
          }
        }
      });
  }

  void joinRoom(String roomId) {
    if (kDebugMode) {
      debugPrint("** SocketService: joinRoom called for roomId: $roomId");
    }
    _activeRoomIds.add(roomId); // Add to active rooms set
    if (socket != null && socket!.connected) {
      // Emit an object with the roomId key
      socket!.emit('joinRoom', {'roomId': roomId});
      if (kDebugMode) {
        debugPrint(
          '** SocketService: Emitted joinRoom event for room: $roomId',
        ); // Added log marker
      }
    } else {
      if (kDebugMode) {
        debugPrint(
          'Socket not connected, will join room $roomId when connected.',
        );
      }
    }
  }

  void leaveRoom(String roomId) {
    _activeRoomIds.remove(roomId); // Remove from active rooms set
    if (socket != null && socket!.connected) {
      socket!.emit('leaveRoom', roomId);
      if (kDebugMode) {
        debugPrint('Left room: $roomId');
      }
    } else {
      if (kDebugMode) {
        debugPrint('Socket not connected, cannot leave room.');
      }
    }
  }

  void emitTyping(String roomId, bool isTyping) {
    if (socket != null && socket!.connected) {
      socket!.emit('typing', {'roomId': roomId, 'isTyping': isTyping});
    }
  }

  void emitMarkRead(String roomId, {DateTime? upTo}) {
    if (socket != null && socket!.connected) {
      socket!.emit('markRead', {
        'roomId': roomId,
        if (upTo != null) 'upTo': upTo.toUtc().toIso8601String(),
      });
    }
  }

  void disposeStreams() {
    for (final c in <StreamController<dynamic>>[
      _connectionStatusController,
      _reconnectingStatusController,
      _messageController,
      reactionChanges,
      _typingController,
      _readReceiptController,
      _roomRenamedController,
      _roomPinChangedController,
      _sessionRevokedController,
      _callEventController,
      _friendJoinedController,
      _referralRewardController,
    ]) {
      if (!c.isClosed) {
        c.close();
      }
    }
    _stopReconnectingTimer();
  }

  // StreamController들을 재생성하는 메소드
  void resetStreamControllers() {
    if (_connectionStatusController.isClosed) {
      if (kDebugMode) {
        debugPrint('** SocketService: 연결 상태 스트림 컨트롤러 재생성');
      }
      _connectionStatusController = StreamController<bool>.broadcast();
    }
    if (_reconnectingStatusController.isClosed) {
      if (kDebugMode) {
        debugPrint('** SocketService: 재연결 상태 스트림 컨트롤러 재생성');
      }
      _reconnectingStatusController = StreamController<bool>.broadcast();
    }
    if (_messageController.isClosed) {
      if (kDebugMode) {
        debugPrint('** SocketService: 메시지 스트림 컨트롤러 재생성');
      }
      _messageController = StreamController<ChatMessage>.broadcast();
    }
    if (reactionChanges.isClosed) {
      reactionChanges = StreamController<String>.broadcast();
    }
    if (_typingController.isClosed) {
      _typingController = StreamController<TypingEvent>.broadcast();
    }
    if (_readReceiptController.isClosed) {
      _readReceiptController = StreamController<ReadReceiptEvent>.broadcast();
    }
    if (_roomRenamedController.isClosed) {
      _roomRenamedController = StreamController<RoomRenamedEvent>.broadcast();
    }
    if (_roomPinChangedController.isClosed) {
      _roomPinChangedController =
          StreamController<RoomPinChangedEvent>.broadcast();
    }
    if (_sessionRevokedController.isClosed) {
      _sessionRevokedController = StreamController<String>.broadcast();
    }
    if (_callEventController.isClosed) {
      _callEventController =
          StreamController<Map<String, dynamic>>.broadcast();
    }
    if (_friendJoinedController.isClosed) {
      _friendJoinedController =
          StreamController<Map<String, dynamic>>.broadcast();
    }
    if (_referralRewardController.isClosed) {
      _referralRewardController =
          StreamController<Map<String, dynamic>>.broadcast();
    }
  }

  void _stopReconnectingTimer() {
    _reconnectingTimer?.cancel();
    _reconnectingTimer = null;
  }

  // Method to update the socket's auth token dynamically
  void updateAuthToken(String newToken) {
    if (socket != null) {
      // Update the auth map with the new token. The NestJS gateway reads
      // handshake.auth.token and also accepts the Authorization header used
      // during the initial connection.
      socket!.auth = {'token': newToken};
      socket!.io.options?['extraHeaders'] = {
        'Authorization': 'Bearer $newToken',
      };
      if (kDebugMode) {
        debugPrint('Socket auth token updated.');
      }
      // If disconnected while in foreground and no connect is in flight, reconnect cleanly.
      if (!socket!.connected &&
          !_isInBackground &&
          !_intentionalDisconnect &&
          !_sessionRevoked &&
          _initFuture == null) {
        if (kDebugMode) {
          debugPrint(
            'Socket disconnected, attempting to reconnect with new token.',
          );
        }
        initSocket();
      }
    } else {
      if (kDebugMode) {
        debugPrint('Socket not initialized, cannot update token.');
      }
    }
  }

  // --- WidgetsBindingObserver Implementation ---
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    super.didChangeAppLifecycleState(state);
    if (kDebugMode) {
      debugPrint('App lifecycle state changed: $state');
    }
    switch (state) {
      case AppLifecycleState.resumed:
        _isInBackground = false;
        _intentionalDisconnect = false;
        initSocket();
        break;
      case AppLifecycleState.inactive:
        // App is inactive (e.g., phone call, multitasking view)
        break;
      case AppLifecycleState.paused:
        if (!DevicePlatform.isMobile) break;
        _isInBackground = true;
        _intentionalDisconnect = true;
        _cancelReconnectTimer();
        _emitReconnecting(false);
        _completePendingConnect(false);
        // The server suppresses push for users connected to the room.
        // Disconnect explicitly instead of waiting for iOS to suspend us.
        // Keep active room IDs so the resumed connection can rejoin them.
        socket?.disconnect();
        break;
      case AppLifecycleState.detached:
        // App is detached (terminated or Flutter engine is destroyed)
        // Ensure resources are cleaned up.
        dispose(); // Call dispose when detached
        break;
      case AppLifecycleState.hidden:
        // Not typically used on mobile, more for desktop/web when window is hidden.
        break;
    }
  }

  // --- Dispose Method ---
  void dispose() {
    if (kDebugMode) {
      debugPrint('Disposing SocketService...');
    }
    _intentionalDisconnect = true;
    _cancelReconnectTimer();
    _completePendingConnect(false);
    _activeRoomIds.clear(); // Clear active rooms
    if (_observerAdded) {
      WidgetsBinding.instance.removeObserver(this);
      _observerAdded = false;
      if (kDebugMode) {
        debugPrint('WidgetsBindingObserver removed.');
      }
    }
    disposeStreams(); // Close streams
    _disposeCurrentSocket();
    _processedMessageIds.clear(); // Clear the processed IDs on dispose
    if (kDebugMode) {
      debugPrint('SocketService disposed.');
    }
  }

  Future<void> disconnect() async {
    _intentionalDisconnect = true;
    _cancelReconnectTimer();
    _emitReconnecting(false);
    _completePendingConnect(false);
    if (socket != null) {
      final wasConnected = _isConnected;
      _disposeCurrentSocket();
      if (wasConnected && !_connectionStatusController.isClosed) {
        _connectionStatusController.add(false); // Notify listeners
      }
      if (kDebugMode) {
        debugPrint('웹소켓 연결 종료 (SocketService.disconnect)');
      }
    } else {
      _isConnected = false;
      _isInitialized = false;
      if (kDebugMode) {
        debugPrint('웹소켓 연결 종료 요청 - 소켓이 이미 null입니다.');
      }
    }
  }

  void _cancelReconnectTimer() {
    _reconnectTimer?.cancel();
    _reconnectTimer = null;
  }

  void _emitReconnecting(bool value) {
    _isReconnecting = value;
    if (!_reconnectingStatusController.isClosed) {
      _reconnectingStatusController.add(value);
    }
  }

  bool get isReconnecting => _isReconnecting;

  void _scheduleReconnect({bool immediateFirstAttempt = false}) {
    if (_isInBackground || _intentionalDisconnect || _sessionRevoked) return;
    if (isConnected || _initFuture != null) return;
    if (_reconnectTimer?.isActive ?? false) return;

    _reconnectAttempts++;
    const backoffSeconds = [2, 4, 8, 15];
    final int delaySeconds = (immediateFirstAttempt && _reconnectAttempts == 1)
        ? 1
        : backoffSeconds[(_reconnectAttempts - 1).clamp(0, backoffSeconds.length - 1)];

    _emitReconnecting(true);
    if (kDebugMode) {
      debugPrint(
        '소켓 재연결 시도 중 ($delaySeconds초 후, 시도 #$_reconnectAttempts)...',
      );
    }

    _reconnectTimer = Timer(Duration(seconds: delaySeconds), () async {
      _reconnectTimer = null;
      if (_isInBackground ||
          _intentionalDisconnect ||
          _sessionRevoked ||
          isConnected) {
        _emitReconnecting(false);
        return;
      }

      await initSocket();
      if (isConnected ||
          _isInBackground ||
          _intentionalDisconnect ||
          _sessionRevoked) {
        _emitReconnecting(false);
      }
    });
  }
}
