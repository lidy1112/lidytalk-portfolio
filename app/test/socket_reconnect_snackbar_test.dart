import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/screens/chat/mixins/chat_connection_mixin.dart';
import 'package:lidytalk/services/chat_service.dart';
import 'package:lidytalk/services/hive_service.dart';
import 'package:lidytalk/services/socket_service.dart';
import 'package:lidytalk/services/sound_effect_service.dart';
import 'package:provider/provider.dart';

class _FakeSocketService implements SocketService {
  final _connectionController = StreamController<bool>.broadcast();
  final _reconnectingController = StreamController<bool>.broadcast();
  final _messageController = StreamController<ChatMessage>.broadcast();

  bool connected = true;
  bool inBackground = false;
  bool intentionalDisconnect = false;
  final List<String> joinedRooms = [];

  @override
  bool get isConnected => connected;

  @override
  bool get isInBackground => inBackground;

  @override
  bool get isIntentionalDisconnect => intentionalDisconnect;

  @override
  Stream<bool> get connectionStatusStream => _connectionController.stream;

  @override
  Stream<bool> get reconnectingStatusStream => _reconnectingController.stream;

  @override
  Stream<ChatMessage> get messageStream => _messageController.stream;

  @override
  void resetStreamControllers() {}

  @override
  Future<bool> initSocket() async => connected;

  @override
  void joinRoom(String roomId) {
    joinedRooms.add(roomId);
  }

  void emitStatus(bool value) {
    connected = value;
    _connectionController.add(value);
  }

  Future<void> close() async {
    await _connectionController.close();
    await _reconnectingController.close();
    await _messageController.close();
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeHiveService implements HiveService {
  final _deletedController = StreamController<BoxEvent>.broadcast();

  @override
  Stream<BoxEvent> watchDeletedMessages(String roomId) =>
      _deletedController.stream;

  @override
  Set<String> deletedMessageIds(String roomId) => <String>{};

  @override
  Future<List<ChatMessage>> getChatMessages(String roomId) async =>
      <ChatMessage>[];

  @override
  Future<DateTime?> getLastMessageTimestamp(String roomId) async => null;

  Future<void> close() => _deletedController.close();

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeChatService implements ChatService {
  @override
  Future<List<ChatMessage>> getMessages(
    String chatroomId, {
    DateTime? since,
  }) async => <ChatMessage>[];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeSoundEffectService with ChangeNotifier implements SoundEffectService {
  int snackbarSoundCount = 0;

  @override
  Future<void> playSnackbarNotification() async {
    snackbarSoundCount++;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _TestChatWidget extends StatefulWidget {
  const _TestChatWidget({
    required this.socketService,
    required this.hiveService,
    required this.chatService,
  });

  final SocketService socketService;
  final HiveService hiveService;
  final ChatService chatService;

  @override
  State<_TestChatWidget> createState() => _TestChatWidgetState();
}

class _TestChatWidgetState extends State<_TestChatWidget>
    with ChatConnectionMixin<_TestChatWidget> {
  final FocusNode _focusNode = FocusNode();
  List<ChatMessage> _messages = [];
  final Set<String> _processedIds = {};

  @override
  void initState() {
    super.initState();
    unawaited(initChatConnection());
  }

  @override
  void dispose() {
    disposeChatConnection();
    _focusNode.dispose();
    super.dispose();
  }

  @override
  SocketService get socketService => widget.socketService;

  @override
  HiveService get hiveService => widget.hiveService;

  @override
  ChatService get chatService => widget.chatService;

  @override
  String get chatroomId => 'room-1';

  @override
  Function(VoidCallback) get updateState => setState;

  @override
  BuildContext get screenContext => context;

  @override
  bool get isComponentMounted => mounted;

  @override
  List<ChatMessage> get messages => _messages;

  @override
  void setMessages(List<ChatMessage> newMessages) {
    if (mounted) {
      setState(() => _messages = newMessages);
    }
  }

  @override
  Set<String> get processedMessageIds => _processedIds;

  @override
  void Function() get scrollToBottom => () {};

  @override
  void Function(ChatMessage) get handleTappedAudioNotification => (_) {};

  @override
  void Function(bool) get setIsLoading => (_) {};

  @override
  FocusNode get messageFocusNode => _focusNode;

  @override
  String? get currentUserId => 'user-1';

  @override
  Widget build(BuildContext context) {
    return const Scaffold(body: Center(child: Text('ChatBody')));
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;

  setUp(() async {
    tempDir = await Directory.systemTemp.createTemp('lidytalk_socket_test_');
    Hive.init(tempDir.path);
    await Hive.openBox<String>('authBox');
    await Hive.openBox<UserProfile>('profileBox');
  });

  tearDown(() async {
    SocketService().dispose();
    await Hive.close();
    if (tempDir.existsSync()) {
      await tempDir.delete(recursive: true);
    }
  });

  Future<void> pumpHarness(
    WidgetTester tester, {
    required _FakeSocketService socketService,
    required _FakeHiveService hiveService,
    required _FakeChatService chatService,
    required _FakeSoundEffectService soundService,
  }) async {
    await tester.pumpWidget(
      ChangeNotifierProvider<SoundEffectService>.value(
        value: soundService,
        child: MaterialApp(
          home: _TestChatWidget(
            socketService: socketService,
            hiveService: hiveService,
            chatService: chatService,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets(
    'intentional background pause disconnect does not show lost connection snackbar',
    (tester) async {
      final fakeSocket = _FakeSocketService();
      final fakeHive = _FakeHiveService();
      final fakeChat = _FakeChatService();
      final fakeSound = _FakeSoundEffectService();

      await pumpHarness(
        tester,
        socketService: fakeSocket,
        hiveService: fakeHive,
        chatService: fakeChat,
        soundService: fakeSound,
      );

      fakeSocket.inBackground = true;
      fakeSocket.intentionalDisconnect = true;
      fakeSocket.emitStatus(false);

      await tester.pump(const Duration(seconds: 4));

      expect(
        find.text('Message server connection lost. Reconnecting...'),
        findsNothing,
      );
      expect(fakeSound.snackbarSoundCount, 0);

      await tester.pumpWidget(const SizedBox());
      await fakeSocket.close();
      await fakeHive.close();
    },
  );

  testWidgets(
    'transient foreground disconnect reconnecting under 3s suppresses snackbar',
    (tester) async {
      final fakeSocket = _FakeSocketService();
      final fakeHive = _FakeHiveService();
      final fakeChat = _FakeChatService();
      final fakeSound = _FakeSoundEffectService();

      await pumpHarness(
        tester,
        socketService: fakeSocket,
        hiveService: fakeHive,
        chatService: fakeChat,
        soundService: fakeSound,
      );

      fakeSocket.joinedRooms.clear();
      fakeSocket.emitStatus(false);
      await tester.pump(const Duration(milliseconds: 1500));

      expect(
        find.text('Message server connection lost. Reconnecting...'),
        findsNothing,
      );

      fakeSocket.emitStatus(true);
      await tester.pump(const Duration(seconds: 3));

      expect(
        find.text('Message server connection lost. Reconnecting...'),
        findsNothing,
      );
      expect(fakeSound.snackbarSoundCount, 0);
      expect(fakeSocket.joinedRooms, contains('room-1'));

      await tester.pumpWidget(const SizedBox());
      await fakeSocket.close();
      await fakeHive.close();
    },
  );

  testWidgets(
    'persistent foreground disconnect shows snackbar after 3s and hides on reconnect',
    (tester) async {
      final fakeSocket = _FakeSocketService();
      final fakeHive = _FakeHiveService();
      final fakeChat = _FakeChatService();
      final fakeSound = _FakeSoundEffectService();

      await pumpHarness(
        tester,
        socketService: fakeSocket,
        hiveService: fakeHive,
        chatService: fakeChat,
        soundService: fakeSound,
      );

      fakeSocket.emitStatus(false);
      await tester.pump(const Duration(seconds: 2));
      expect(
        find.text('Message server connection lost. Reconnecting...'),
        findsNothing,
      );

      await tester.pump(const Duration(seconds: 1));
      await tester.pump();
      expect(
        find.text('Message server connection lost. Reconnecting...'),
        findsOneWidget,
      );
      expect(fakeSound.snackbarSoundCount, 1);

      fakeSocket.emitStatus(true);
      await tester.pumpAndSettle();
      expect(
        find.text('Message server connection lost. Reconnecting...'),
        findsNothing,
      );

      await tester.pumpWidget(const SizedBox());
      await fakeSocket.close();
      await fakeHive.close();
    },
  );

  test(
    'SocketService disconnect and resumed lifecycle flags and concurrent initSocket coalescing',
    () async {
      final service = SocketService();
      final results = await Future.wait([
        service.initSocket(),
        service.initSocket(),
      ]);
      expect(results, [false, false]);

      await service.disconnect();
      expect(service.isIntentionalDisconnect, isTrue);

      service.didChangeAppLifecycleState(AppLifecycleState.resumed);
      expect(service.isInBackground, isFalse);
      expect(service.isIntentionalDisconnect, isFalse);
    },
  );
}
