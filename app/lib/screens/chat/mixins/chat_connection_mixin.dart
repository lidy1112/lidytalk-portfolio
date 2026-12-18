// lib/screens/chat/mixins/chat_connection_mixin.dart
import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/services/chat_service.dart';
import 'package:lidytalk/services/hive_service.dart';
import 'package:lidytalk/services/socket_service.dart';
import 'package:lidytalk/services/sound_effect_service.dart';
import 'package:provider/provider.dart';

// Define the required state properties and methods for the mixin
mixin ChatConnectionMixin<T extends StatefulWidget> on State<T> {
  // Dependencies (need to be available in the State using this mixin)
  SocketService get socketService; // Provide via getter
  HiveService get hiveService; // Provide via getter
  ChatService get chatService; // Provide via getter
  String get chatroomId; // Provide via getter
  Function(VoidCallback) get updateState; // Provide setState via getter
  BuildContext get screenContext; // Provide context via getter
  bool get isComponentMounted; // Provide mounted via getter
  List<ChatMessage> get messages; // Provide _messages list via getter
  void setMessages(
    List<ChatMessage> newMessages,
  ); // Provide setter for _messages
  Set<String>
  get processedMessageIds; // Provide _processedMessageIds set via getter
  void Function()
  get scrollToBottom; // Provide _scrollToBottom method via getter
  // void Function(ChatMessage) get handleAutoPlay; // Removed requirement - will call directly
  void Function(ChatMessage)
  get handleTappedAudioNotification; // Provide method to handle tap
  void Function(bool) get setIsLoading; // Declare as getter
  FocusNode get messageFocusNode; // Provide focus node getter
  String? get currentUserId; // 현재 로그인한 사용자 ID getter (null 허용)

  // State managed by this mixin
  StreamSubscription? deletionSubscription;
  StreamSubscription? messageSubscription;
  StreamSubscription? connectionStatusSubscription;
  StreamSubscription? reconnectingSubscription;
  bool isReconnecting = false;
  Timer? _connectionLostSnackBarTimer;
  bool _connectionLostSnackBarShown = false;
  bool _isSettingUpConnection = false;

  // 알림음 중복 방지를 위한 내부 트래킹
  final Set<String> _notifiedMessageIds = {};

  // Initialization for Connection Handling
  Future<void> initChatConnection() {
    deletionSubscription = hiveService.watchDeletedMessages(chatroomId).listen((event) {
      if (isComponentMounted) {
        final deleted = hiveService.deletedMessageIds(chatroomId);
        setMessages(messages.where((m) => !deleted.contains(m.id)).toList());
      }
    });
    listenForConnectionStatus();
    listenForReconnectingStatus();
    return setupInitialConnection();
  }

  // Dispose method for Connection Handling
  void disposeChatConnection() {
    _connectionLostSnackBarTimer?.cancel();
    _connectionLostSnackBarTimer = null;
    deletionSubscription?.cancel();
    messageSubscription?.cancel();
    connectionStatusSubscription?.cancel();
    reconnectingSubscription?.cancel();
    // Leave room and disconnect socket (handled in ChatScreen's dispose for now)
  }

  void _showConnectionSnackBar(String message) {
    if (!isComponentMounted) return;
    try {
      final soundService = Provider.of<SoundEffectService>(
        screenContext,
        listen: false,
      );
      soundService.playSnackbarNotification();
    } catch (e) {
      if (kDebugMode) {
        debugPrint("** ChatConnectionMixin: 스낵바 알림음 재생 오류: $e");
      }
    }
    ScaffoldMessenger.of(screenContext).showSnackBar(
      SnackBar(content: Text(message)),
    );
  }

  // 앱 진입 시 처음 소켓 연결을 설정하고 메시지 로드 및 리스닝 설정
  Future<void> setupInitialConnection() async {
    if (kDebugMode) {
      debugPrint("** ChatConnectionMixin: 초기 연결 설정 시작. 대화방에서 웹소켓 초기화");
    }

    _isSettingUpConnection = true;
    try {
      // 1. 먼저 소켓 연결 확인/설정
      bool showedFailureSnackBar = false;
      if (!socketService.isConnected) {
        if (kDebugMode) {
          debugPrint("** ChatConnectionMixin: 소켓이 연결되지 않음. 초기화 및 연결 시도...");
        }
        socketService.resetStreamControllers(); // Reset streams if needed

        bool success = false;
        int attempts = 0;
        while (!success && attempts < 3 && isComponentMounted) {
          if (socketService.isInBackground) break;
          attempts++;
          if (kDebugMode) {
            debugPrint("** ChatConnectionMixin: 소켓 초기화 시도 #$attempts");
          }
          try {
            success = await socketService.initSocket();
          } catch (e) {
            if (kDebugMode) {
              debugPrint("** ChatConnectionMixin: 소켓 초기화 중 오류 발생: $e");
            }
            success = false;
          }

          if (success) {
            if (kDebugMode) {
              debugPrint("** ChatConnectionMixin: 소켓 초기화 성공 (시도 #$attempts)");
            }
            if (mounted) {
              ScaffoldMessenger.of(context).hideCurrentSnackBar();
            }
            break;
          } else {
            if (kDebugMode) {
              debugPrint("** ChatConnectionMixin: 소켓 초기화 실패 (시도 #$attempts)");
            }
            if (socketService.isInBackground) break;
            if (attempts < 3 && isComponentMounted) {
              _showConnectionSnackBar('Connecting to message server... ($attempts/3)');
              await Future.delayed(Duration(seconds: 2 * attempts));
            } else if (isComponentMounted) {
              showedFailureSnackBar = true;
              _showConnectionSnackBar('Message server connection failed. Chat may be limited.');
            }
          }
        }
      } else {
        if (kDebugMode) {
          debugPrint("** ChatConnectionMixin: 소켓이 이미 연결됨");
        }
      }

      // 2. 초기 메시지 로드
      await loadInitialMessages(); // Use mixin's method

      if (isComponentMounted) {
        // 3. 탭된 메시지 처리 (Triggered from ChatScreen initState after mixin init)
        // This part remains in ChatScreen's initState as it depends on widget properties

        // 4. 채팅방 참가 및 메시지 리스너 설정
        if (kDebugMode) {
          debugPrint("** ChatConnectionMixin: 채팅방 참가 및 메시지 리스너 설정");
        }
        if (socketService.isConnected) {
          socketService.joinRoom(chatroomId);
          listenForMessages(); // Use mixin's method
        } else {
          if (kDebugMode) {
            debugPrint("** ChatConnectionMixin: 소켓 연결 없음. 채팅방 참가 불가");
          }
          if (!showedFailureSnackBar && !socketService.isInBackground) {
            _showConnectionSnackBar(
              'Not connected to the message server. Receiving messages may be limited.',
            );
          }
        }

        // 5. 포커스 설정 (Handled in ChatScreen initState)
      }
    } finally {
      _isSettingUpConnection = false;
    }
  }

  void listenForConnectionStatus() {
    connectionStatusSubscription?.cancel();
    if (kDebugMode) {
      debugPrint("** ChatConnectionMixin: 소켓 연결 상태 리스너 설정");
    }

    connectionStatusSubscription = socketService.connectionStatusStream.listen((
      isConnected,
    ) {
      if (kDebugMode) {
        debugPrint('** ChatConnectionMixin: 연결 상태 변경: $isConnected, 채팅방: $chatroomId');
      }

      if (isConnected && isComponentMounted) {
        _connectionLostSnackBarTimer?.cancel();
        _connectionLostSnackBarTimer = null;
        if (kDebugMode) {
          debugPrint('** ChatConnectionMixin: 소켓 연결됨. 채팅방 참가: $chatroomId');
        }
        socketService.joinRoom(chatroomId);
        if (messageSubscription != null) unawaited(loadInitialMessages());
        if (_connectionLostSnackBarShown && mounted) {
          _connectionLostSnackBarShown = false;
          ScaffoldMessenger.of(context).hideCurrentSnackBar();
        }
        if (messageSubscription == null || messageSubscription!.isPaused) {
          // Check if paused too
          if (kDebugMode) {
            debugPrint("** ChatConnectionMixin: 메시지 리스너 재설정 또는 재개");
          }
          listenForMessages();
        }
      } else if (!isConnected && isComponentMounted) {
        if (kDebugMode) {
          debugPrint('** ChatConnectionMixin: 소켓 연결 끊김. 채팅방: $chatroomId');
        }
        // Optionally pause the message listener when disconnected
        messageSubscription?.pause();

        // Ignore intentional disconnects (mobile background pause / explicit logout)
        // and initial connection setup retries; defer foreground warning briefly so
        // fast reconnects do not flash an error snackbar.
        if (_isSettingUpConnection ||
            socketService.isInBackground ||
            socketService.isIntentionalDisconnect) {
          _connectionLostSnackBarTimer?.cancel();
          _connectionLostSnackBarTimer = null;
          return;
        }

        _connectionLostSnackBarTimer?.cancel();
        _connectionLostSnackBarTimer = Timer(const Duration(seconds: 3), () {
          _connectionLostSnackBarTimer = null;
          if (!isComponentMounted ||
              _isSettingUpConnection ||
              socketService.isConnected ||
              socketService.isInBackground ||
              socketService.isIntentionalDisconnect ||
              _connectionLostSnackBarShown) {
            return;
          }
          _connectionLostSnackBarShown = true;
          _showConnectionSnackBar('Message server connection lost. Reconnecting...');
        });
      }
    });
  }

  // 메시지를 DB에 저장하고 UI를 갱신하는 공통 메서드
  Future<void> processAndAddMessage(ChatMessage message) async {
    if (!isComponentMounted) return;

    // 1. DB에 저장 (이미 존재하면 업데이트)
    try {
      await hiveService.addChatMessage(chatroomId, message);
      if (kDebugMode) {
        debugPrint("** ChatConnectionMixin: 메시지 ID ${message.id} Hive 저장 완료");
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint("** ChatConnectionMixin: Hive 저장 오류: $e");
      }
    }

    // 2. UI 갱신을 위해 DB에서 최신 목록 로드 (사용자 요구사항: DB에서 다시 로드)
    final allMessages = await hiveService.getChatMessages(chatroomId);
    
    if (isComponentMounted) {
      // 현재 리스트와 새로운 리스트가 동일한지 확인 (불필요한 리빌드 방지)
      // 단, 메시지 객체 내부 정보(번역 등)가 변경되었을 수 있으므로 주의 필요.
      // 여기선 사용자 요구사항에 따라 항상 갱신함.
      setMessages(allMessages);
      
      // processedIds 업데이트
      for (var msg in allMessages) {
        processedMessageIds.add(msg.id);
      }

      // 3. 알림음 및 스크롤 처리
      // 중복 수신된 메시지에 대해 알림음이 중복으로 울리는 것을 방지하기 위해 
      // 이미 처리된 ID 리스트를 활용함. (단, UI 갱신은 위에서 항상 수행)
      if (!chatService.isRoomMuted(chatroomId) && message.senderId != currentUserId && !_notifiedMessageIds.contains(message.id)) {
        _notifiedMessageIds.add(message.id);
        try {
          if (mounted) {
            final soundService = Provider.of<SoundEffectService>(
              context,
              listen: false,
            );
            soundService.playMessageNotification(messageId: message.id);
          }
        } catch (e) {
          if (kDebugMode) {
            debugPrint("** ChatConnectionMixin: 알림음 재생 오류: $e");
          }
        }
      }

      // 새 메시지 수신 시 하단 스크롤
      Future.delayed(const Duration(milliseconds: 100), () {
        if (isComponentMounted) {
          scrollToBottom();
        }
      });

      // 자동 재생 처리
      (this as dynamic).handleAutoPlay(message);
    }
  }

  void listenForMessages() {
    // If subscription exists and is paused, resume it
    if (messageSubscription != null && messageSubscription!.isPaused) {
      if (kDebugMode) {
        debugPrint("** ChatConnectionMixin: Resuming existing message listener.");
      }
      messageSubscription!.resume();
      return;
    }
    // If subscription exists and is active, do nothing
    if (messageSubscription != null && !messageSubscription!.isPaused) {
      if (kDebugMode) {
        debugPrint("** ChatConnectionMixin: Message listener already active.");
      }
      return;
    }

    // Otherwise, create a new subscription
        if (kDebugMode) {
          debugPrint("** ChatConnectionMixin: Creating new message listener.");
        }
    messageSubscription = socketService.messageStream.listen(
      (message) async {
        if (kDebugMode) {
          debugPrint(
            "** ChatConnectionMixin: 메시지 수신: ID=${message.id}, 채팅방=${message.chatroomId}, 발신자=${message.senderId}",
          );
        }
        if (message.chatroomId == chatroomId) {
          // 중복 처리 방지는 processAndAddMessage 내부의 HiveService가 처리하지만,
          // 빠른 UI 응답을 위해 여기서도 체크할 수 있음. 
          // 다만 사용자 요구사항인 "DB 저장 후 재로드"를 충실히 따름.
          await processAndAddMessage(message);
        } else {
          if (kDebugMode) {
            debugPrint(
              "** ChatConnectionMixin: 다른 채팅방 메시지 (${message.chatroomId}), 무시",
            );
          }
        }
      },
      onError: (error) {
        if (kDebugMode) {
          debugPrint("** ChatConnectionMixin: 메시지 스트림 에러: $error");
        }
        // Consider attempting to re-establish the listener here or notifying the user
      },
      onDone: () {
        if (kDebugMode) {
          debugPrint("** ChatConnectionMixin: Message stream closed.");
        }
        // Clear the closed subscription; listenForConnectionStatus() will
        // re-subscribe once the socket reconnects with fresh streams.
        messageSubscription = null;
      },
      cancelOnError: false, // Keep listening even after an error
    );
  }

  void listenForReconnectingStatus() {
    reconnectingSubscription?.cancel();
    reconnectingSubscription = socketService.reconnectingStatusStream.listen((
      isReconnectingStatus,
    ) {
      if (isComponentMounted) {
        updateState(() {
          isReconnecting = isReconnectingStatus;
        });
      }
    });
  }

  Future<void> loadInitialMessages() async {
    if (kDebugMode) {
      debugPrint("** ChatConnectionMixin: Loading messages for chatroom: $chatroomId");
    }
    if (!isComponentMounted) return;
    setIsLoading(true); // Use setter
    List<ChatMessage> localMessages = [];
    DateTime? lastTimestamp;

    try {
      localMessages = await hiveService.getChatMessages(chatroomId);
      if (kDebugMode) {
        debugPrint(
          "** ChatConnectionMixin: Loaded ${localMessages.length} messages from Hive.",
        );
      }
      if (isComponentMounted) {
        setMessages(localMessages); // Use setter
        processedMessageIds.clear();
        processedMessageIds.addAll(localMessages.map((m) => m.id));
        _notifiedMessageIds.clear();
        _notifiedMessageIds.addAll(localMessages.map((m) => m.id));
        if (kDebugMode) {
          debugPrint(
            "** ChatConnectionMixin: Populated _processedMessageIds and _notifiedMessageIds with ${localMessages.length} IDs from Hive.",
          );
        }
        if (localMessages.isNotEmpty) {
          // Delay scroll slightly to ensure layout is complete
          Future.delayed(const Duration(milliseconds: 150), () {
            if (isComponentMounted) {
              scrollToBottom();
            }
          });
        }
      }
      lastTimestamp = await hiveService.getLastMessageTimestamp(chatroomId);
      if (kDebugMode) {
        debugPrint(
          "** ChatConnectionMixin: Last message timestamp from Hive: $lastTimestamp",
        );
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint("** ChatConnectionMixin: Error loading messages from Hive: $e");
      }
      // Don't stop loading here, still try server fetch
    }

    try {
      if (kDebugMode) {
        debugPrint(
          "** ChatConnectionMixin: Fetching new messages from server since: $lastTimestamp",
        );
      }
      final newMessages = await chatService.getMessages(
        chatroomId,
        since: lastTimestamp,
      );
      if (kDebugMode) {
        debugPrint(
          "** ChatConnectionMixin: Fetched ${newMessages.length} new messages from server.",
        );
      }

      if (isComponentMounted) {
        final List<ChatMessage> messagesToAdd = [];
        for (var newMessage in newMessages) {
          if (!processedMessageIds.contains(newMessage.id)) {
            messagesToAdd.add(newMessage);
            processedMessageIds.add(newMessage.id);
          } else {
            if (kDebugMode) {
              debugPrint(
                "** ChatConnectionMixin: Server message ID ${newMessage.id} already processed (likely from Hive). Skipping.",
              );
            }
          }
        }

        if (messagesToAdd.isNotEmpty) {
          if (kDebugMode) {
            debugPrint(
              "** ChatConnectionMixin: Adding ${messagesToAdd.length} new messages from server fetch to UI.",
            );
          }
          // Get current messages, add new ones, sort, then update state
          List<ChatMessage> updatedMessages = List.from(
            messages,
          ); // Create copy
          updatedMessages.addAll(messagesToAdd);
          updatedMessages.sort((a, b) => a.timestamp.compareTo(b.timestamp));
          setMessages(updatedMessages); // Update state via setter
          
          // 알림음 대상에서도 제외 (이미 서버에서 가져온 것이므로)
          _notifiedMessageIds.addAll(messagesToAdd.map((m) => m.id));

          // Delay scroll slightly
          Future.delayed(const Duration(milliseconds: 150), () {
            if (isComponentMounted) {
              scrollToBottom();
            }
          });

        } else {
          if (kDebugMode) {
            debugPrint(
              "** ChatConnectionMixin: No new messages to add from server fetch.",
            );
          }
        }
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint(
          "** ChatConnectionMixin: Error fetching new messages from server: $e",
        );
      }
      if (mounted) {
        // Play snackbar notification sound
        try {
          final soundService = Provider.of<SoundEffectService>(context, listen: false);
          soundService.playSnackbarNotification();
        } catch (e2) {
          if (kDebugMode) {
            debugPrint("** ChatConnectionMixin: 스낵바 알림음 재생 오류: $e2");
          }
        }

        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to load new messages: ${e.toString()}'),
          ),
        );
      }
    } finally {
      if (isComponentMounted) {
        setIsLoading(false); // Use setter
      }
    }
  }
}
