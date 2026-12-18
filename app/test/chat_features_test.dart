import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/chatroom.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/providers/notification_provider.dart';
import 'package:lidytalk/screens/chat/widgets/message_list_view.dart';
import 'package:lidytalk/screens/main/chat_list_screen.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/settings_service.dart';
import 'package:lidytalk/services/video_call_service.dart';
import 'package:lidytalk/widgets/app_lock_gate.dart';
import 'package:lidytalk/widgets/chatroom_avatar.dart';
import 'package:lidytalk/widgets/link_preview_card.dart';

class _QuietNotifications extends NotificationProvider {
  @override
  Future<void> fetchAndUpdateBadgeCount() async {}
  @override
  Future<void> fetchNotifications() async {}
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    if (!Hive.isAdapterRegistered(0)) Hive.registerAdapter(UserProfileAdapter());
    if (!Hive.isAdapterRegistered(2)) Hive.registerAdapter(ChatMessageAdapter());
    if (!Hive.isAdapterRegistered(3)) Hive.registerAdapter(ChatroomParticipantAdapter());
    if (!Hive.isAdapterRegistered(4)) Hive.registerAdapter(ChatroomAdapter());
    if (!Hive.isBoxOpen('chatroomsBox')) {
      await Hive.openBox<Chatroom>('chatroomsBox', bytes: Uint8List(0));
    }
    if (!Hive.isBoxOpen('syncBox')) {
      await Hive.openBox<String>('syncBox', bytes: Uint8List(0));
    }
  });

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    AuthService().dio.interceptors.clear();
  });

  tearDown(() {
    AuthService().dio.interceptors.clear();
  });

  test('extractFirstUrl strips trailing punctuation cleanly', () {
    expect(
      extractFirstUrl('Look at https://example.com/path?a=1!'),
      'https://example.com/path?a=1',
    );
    expect(extractFirstUrl('No url here'), isNull);
  });

  test('SettingsService hashes and verifies 4-digit PIN and syncs preview privacy', () async {
    bool? syncedPrivacy;
    AuthService().dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (r, h) {
          if (r.path == '/users/me/notification-privacy') {
            syncedPrivacy = r.data['hideNotificationPreview'] as bool?;
            h.resolve(Response(requestOptions: r, statusCode: 200, data: {}));
            return;
          }
          h.resolve(Response(requestOptions: r, statusCode: 200, data: {}));
        },
      ),
    );

    final settings = SettingsService();
    expect(await settings.hasAppLock(), isFalse);
    await settings.setAppLockPin('2580');
    expect(await settings.hasAppLock(), isTrue);
    expect(await settings.verifyAppLockPin('2580'), isTrue);
    expect(await settings.verifyAppLockPin('1111'), isFalse);
    await settings.clearAppLockPin();
    expect(await settings.hasAppLock(), isFalse);

    await settings.setHideNotificationPreview(true);
    expect(await settings.getHideNotificationPreview(), isTrue);
    expect(syncedPrivacy, isTrue);
  });

  test('VideoCallService.sendInvite sends callType audio when audioOnly is true', () async {
    dynamic sentBody;
    AuthService().dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (r, h) {
          sentBody = r.data;
          h.resolve(Response(requestOptions: r, statusCode: 200));
        },
      ),
    );
    final ok = await VideoCallService().sendInvite('peer-1', 'call_room', audioOnly: true);
    expect(ok, isTrue);
    expect(sentBody, {
      'targetUserId': 'peer-1',
      'roomName': 'call_room',
      'callType': 'audio',
    });
  });

  testWidgets('MessageListView shows unread count, forwarded badge, and triggers swipe reply', (t) async {
    final msg = ChatMessage(
      id: 'm1',
      chatroomId: 'r1',
      senderId: 'me',
      content: 'Hello @Alice',
      timestamp: DateTime(2026, 12, 6, 10, 0),
      metadata: {
        'forwardedFrom': {'messageId': 'old', 'senderName': 'Bob'},
        'mentions': ['u2'],
      },
    );
    ChatMessage? swiped;

    await t.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: MessageListView(
            messages: [msg],
            participantsMap: {
              'me': UserProfile(id: 'me', email: 'me@x.com', nickname: 'Me'),
              'u2': UserProfile(id: 'u2', email: 'a@x.com', nickname: 'Alice'),
            },
            scrollController: ScrollController(),
            currentUserId: 'me',
            isLoading: false,
            onPlayAudio: (_) {},
            onPauseAudio: () {},
            onResumeAudio: () {},
            onDownloadFile: (_, _) {},
            playingMessageId: null,
            playerState: null,
            translations: const {},
            translatingIds: const {},
            onTranslatePressed: (_) {},
            participantReadStates: {
              'me': DateTime(2026, 12, 6, 10, 0),
              'u2': DateTime(2026, 12, 6, 9, 0),
            },
            onSwipeReply: (m) => swiped = m,
          ),
        ),
      ),
    );

    expect(find.text('1'), findsOneWidget);
    expect(find.text('Forwarded'), findsOneWidget);

    await t.drag(find.textContaining('Hello @Alice'), const Offset(100, 0));
    await t.pumpAndSettle();
    expect(swiped?.id, 'm1');
  });

  testWidgets('MessageListView groups consecutive album media into a single grid', (t) async {
    final albumId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    final m1 = ChatMessage(
      id: 'img-1',
      chatroomId: 'r1',
      senderId: 'me',
      content: '',
      messageType: 'image',
      filePath: '/uploads/chat-files/r1/1.jpg',
      fileName: '1.jpg',
      timestamp: DateTime(2026, 12, 6, 10, 0),
      metadata: {'albumId': albumId},
    );
    final m2 = ChatMessage(
      id: 'img-2',
      chatroomId: 'r1',
      senderId: 'me',
      content: '',
      messageType: 'image',
      filePath: '/uploads/chat-files/r1/2.jpg',
      fileName: '2.jpg',
      timestamp: DateTime(2026, 12, 6, 10, 1),
      metadata: {'albumId': albumId},
    );

    await t.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: MessageListView(
            messages: [m1, m2],
            participantsMap: {
              'me': UserProfile(id: 'me', email: 'me@x.com', nickname: 'Me'),
            },
            scrollController: ScrollController(),
            currentUserId: 'me',
            isLoading: false,
            onPlayAudio: (_) {},
            onPauseAudio: () {},
            onResumeAudio: () {},
            onDownloadFile: (_, _) {},
            playingMessageId: null,
            playerState: null,
            translations: const {},
            translatingIds: const {},
            onTranslatePressed: (_) {},
          ),
        ),
      ),
    );

    // Grouped into one message row (1 Wrap grid + 1 timestamp), not 2 separate rows
    expect(find.byType(Wrap), findsOneWidget);
    expect(find.text('10:00'), findsOneWidget);
    expect(find.text('10:01'), findsNothing);
    expect(find.text('2026.12.06'), findsOneWidget);
  });

  testWidgets('AppLockGate blocks access until 4-digit PIN is entered', (t) async {
    final settings = SettingsService();
    await settings.setAppLockPin('1234');

    await t.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: AppLockGate(
          settingsService: settings,
          child: const Scaffold(body: Text('Unlocked Content')),
        ),
      ),
    );
    await t.pumpAndSettle();

    expect(find.text('Enter 4-digit PIN'), findsOneWidget);
    for (final digit in ['1', '2', '3', '4']) {
      await t.tap(find.widgetWithText(OutlinedButton, digit));
      await t.pump();
    }
    await t.pumpAndSettle();
    expect(find.text('Enter 4-digit PIN'), findsNothing);
    expect(find.text('Unlocked Content'), findsOneWidget);
  });

  testWidgets('ChatroomAvatar renders 1:1 initial and group collage', (t) async {
    final p1 = ChatroomParticipant(
      id: 'p1',
      userId: 'u1',
      roomId: 'r1',
      user: UserProfile(id: 'u1', email: 'a@b.c', nickname: 'Alice'),
      joinedAt: DateTime(2026, 1, 1),
    );
    final p2 = ChatroomParticipant(
      id: 'p2',
      userId: 'u2',
      roomId: 'r1',
      user: UserProfile(id: 'u2', email: 'b@b.c', nickname: 'Bob'),
      joinedAt: DateTime(2026, 1, 1),
    );
    final p3 = ChatroomParticipant(
      id: 'p3',
      userId: 'u3',
      roomId: 'r1',
      user: UserProfile(id: 'u3', email: 'c@b.c', nickname: 'Carol'),
      joinedAt: DateTime(2026, 1, 1),
    );

    await t.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Column(
            children: [
              ChatroomAvatar(participants: [p1, p2], currentUserId: 'u1'),
              ChatroomAvatar(participants: [p1, p2, p3], currentUserId: 'u1'),
            ],
          ),
        ),
      ),
    );
    expect(find.text('B'), findsNWidgets(2));
    expect(find.text('C'), findsOneWidget);
  });

  testWidgets('ChatListScreen filters rooms and runs server search', (t) async {
    AuthService().dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (r, h) {
          if (r.path == '/chatrooms') {
            h.resolve(
              Response(
                requestOptions: r,
                statusCode: 200,
                data: {
                  'updated': [
                    {
                      'id': 'r1',
                      'name': 'Alpha Team',
                      'participants': [
                        {'id': 'p1', 'userId': 'u1', 'roomId': 'r1', 'joinedAt': '2026-01-01T00:00:00Z', 'user': {'id': 'u1', 'email': 'u1@x.com', 'nickname': 'U1'}},
                        {'id': 'p2', 'userId': 'u2', 'roomId': 'r1', 'joinedAt': '2026-01-01T00:00:00Z', 'user': {'id': 'u2', 'email': 'u2@x.com', 'nickname': 'U2'}},
                        {'id': 'p3', 'userId': 'u3', 'roomId': 'r1', 'joinedAt': '2026-01-01T00:00:00Z', 'user': {'id': 'u3', 'email': 'u3@x.com', 'nickname': 'U3'}},
                      ],
                      'isPinned': true,
                      'isMuted': false,
                    },
                    {
                      'id': 'r2',
                      'name': 'Lunch Club',
                      'participants': [
                        {'id': 'p4', 'userId': 'u1', 'roomId': 'r2', 'joinedAt': '2026-01-01T00:00:00Z', 'user': {'id': 'u1', 'email': 'u1@x.com', 'nickname': 'U1'}},
                        {'id': 'p5', 'userId': 'u4', 'roomId': 'r2', 'joinedAt': '2026-01-01T00:00:00Z', 'user': {'id': 'u4', 'email': 'u4@x.com', 'nickname': 'U4'}},
                        {'id': 'p6', 'userId': 'u5', 'roomId': 'r2', 'joinedAt': '2026-01-01T00:00:00Z', 'user': {'id': 'u5', 'email': 'u5@x.com', 'nickname': 'U5'}},
                      ],
                      'isPinned': false,
                      'isMuted': false,
                    },
                  ],
                },
              ),
            );
            return;
          }
          if (r.path == '/safety/search') {
            h.resolve(
              Response(
                requestOptions: r,
                statusCode: 200,
                data: {
                  'rooms': ['r2'],
                  'messages': [
                    {
                      'id': 'msg-9',
                      'roomId': 'r2',
                      'content': 'Sushi at noon',
                      'messageType': 'text',
                      'createdAt': '2026-12-06T00:00:00Z',
                    },
                  ],
                },
              ),
            );
            return;
          }
          h.resolve(Response(requestOptions: r, statusCode: 200, data: {}));
        },
      ),
    );

    await t.runAsync(() async {
      await Hive.box<Chatroom>('chatroomsBox').clear();
      await t.pumpWidget(
        MultiProvider(
          providers: [
            ChangeNotifierProvider(create: (_) => AuthProvider()),
            ChangeNotifierProvider<NotificationProvider>(
              create: (_) => _QuietNotifications(),
            ),
          ],
          child: MaterialApp(
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: const ChatListScreen(),
          ),
        ),
      );
      await Future<void>.delayed(const Duration(milliseconds: 100));
    });
    await t.pumpAndSettle();

    expect(find.text('Alpha Team'), findsOneWidget);
    expect(find.text('Lunch Club'), findsOneWidget);

    await t.tap(find.widgetWithText(ChoiceChip, 'Pinned'));
    await t.pumpAndSettle();
    expect(find.text('Alpha Team'), findsOneWidget);
    expect(find.text('Lunch Club'), findsNothing);

    await t.tap(find.widgetWithText(ChoiceChip, 'All'));
    await t.pumpAndSettle();
    await t.enterText(find.byType(TextField), 'Sushi');
    await t.pump(const Duration(milliseconds: 400));
    await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await t.pumpAndSettle();

    expect(find.text('Message results'), findsOneWidget);
    expect(find.text('Sushi at noon'), findsOneWidget);
  });

  test('VideoCallService startCallRecording and endCall send expected payloads', () async {
    final calls = <Map<String, dynamic>>[];
    AuthService().dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          calls.add({'path': options.path, 'data': options.data});
          if (options.path == '/livekit/recording/start') {
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {'recording': true, 'egressId': 'EG_123', 'callType': 'audio'},
              ),
            );
            return;
          }
          handler.resolve(Response(requestOptions: options, statusCode: 200, data: {'ok': true}));
        },
      ),
    );

    final res = await VideoCallService().startCallRecording(
      'call_a_b',
      audioOnly: true,
      peerUserId: 'peer-1',
    );
    expect(res?['recording'], true);
    expect(res?['egressId'], 'EG_123');

    final ended = await VideoCallService().endCall('call_a_b', peerUserId: 'peer-1');
    expect(ended, true);
    expect(calls.length, 2);
    expect(calls[0]['path'], '/livekit/recording/start');
    expect(calls[0]['data'], {
      'roomName': 'call_a_b',
      'callType': 'audio',
      'peerUserId': 'peer-1',
    });
    expect(calls[1]['path'], '/livekit/end');
    expect(calls[1]['data'], {
      'roomName': 'call_a_b',
      'peerUserId': 'peer-1',
    });
  });
}
