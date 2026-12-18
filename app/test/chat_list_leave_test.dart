import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:provider/provider.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/models/chatroom.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/providers/notification_provider.dart';
import 'package:lidytalk/screens/main/chat_list_screen.dart';
import 'package:lidytalk/services/auth_service.dart';

class QuietNotifications extends NotificationProvider {
  @override
  Future<void> fetchAndUpdateBadgeCount() async {}
  @override
  Future<void> fetchNotifications() async {}
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  var left = false,
      deletes = 0,
      failLeave = false,
      muted = false,
      pinned = false;
  var patches = 0;
  final dio = AuthService().dio;
  setUpAll(() async {
    Hive.registerAdapter(ChatroomAdapter());
    await Hive.openBox<Chatroom>('chatroomsBox', bytes: Uint8List(0));
  });
  tearDownAll(() async {
    await Hive.close();
  });
  setUp(() {
    left = false;
    muted = false;
    pinned = false;
    patches = 0;
    deletes = 0;
    failLeave = false;

    dio.interceptors.clear();
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (r, h) {
          if (r.method == 'PATCH') {
            patches++;
            final change = Map<String, dynamic>.from(r.data);
            if (change.containsKey('isMuted')) muted = change['isMuted'];
            if (change.containsKey('isPinned')) pinned = change['isPinned'];
            h.resolve(
              Response(
                requestOptions: r,
                statusCode: 200,
                data: {
                  'isMuted': muted,
                  'isPinned': pinned,
                  'pinnedAt': pinned ? '2026-11-25T00:00:00Z' : null,
                },
              ),
            );
            return;
          }
          if (r.method == 'DELETE') {
            deletes++;
            expect(r.path, '/chatrooms/room/participants/me');
            if (failLeave) {
              h.reject(
                DioException(
                  requestOptions: r,
                  type: DioExceptionType.connectionError,
                ),
              );
              return;
            }
            left = true;
            h.resolve(Response(requestOptions: r, statusCode: 204));
            return;
          }
          expect(r.path, '/chatrooms');
          h.resolve(
            Response(
              requestOptions: r,
              statusCode: 200,
              data: {
                'updated': left
                    ? []
                    : [
                        {
                          'id': 'room',
                          'name': 'Test room',
                          'participants': [],
                          'isMuted': muted,
                          'isPinned': pinned,
                          'pinnedAt': pinned ? '2026-11-25T00:00:00Z' : null,
                        },
                      ],
              },
            ),
          );
        },
      ),
    );
  });
  tearDown(() => dio.interceptors.clear());
  Future<void> showList(WidgetTester t, {bool openLeave = true}) async {
    await t.runAsync(() async {
      await Hive.box<Chatroom>('chatroomsBox').clear();
      await t.pumpWidget(
        MultiProvider(
          providers: [
            ChangeNotifierProvider(create: (_) => AuthProvider()),
            ChangeNotifierProvider<NotificationProvider>(
              create: (_) => QuietNotifications(),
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
    await t.drag(find.text('Chat'), const Offset(-180, 0));
    await t.pumpAndSettle();
    if (!openLeave) return;
    await t.tap(find.widgetWithText(FilledButton, 'Leave'));
    await t.pumpAndSettle();
    expect(find.byType(AlertDialog), findsOneWidget);
    expect(deletes, 0);
  }

  testWidgets(
    'cancel keeps the room; confirmed leave removes it from list and cache',
    (t) async {
      await showList(t);
      await t.tap(find.text('Cancel'));
      await t.pumpAndSettle();
      expect(deletes, 0);
      expect(find.text('Chat'), findsOneWidget);
      await t.drag(find.text('Chat'), const Offset(-180, 0));
      await t.pumpAndSettle();
      await t.tap(find.widgetWithText(FilledButton, 'Leave'));
      await t.pumpAndSettle();
      await t.tap(find.widgetWithText(TextButton, 'Leave'));
      await t.pump(const Duration(milliseconds: 350));
      await t.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 150)),
      );
      await t.pumpAndSettle();
      expect(deletes, 1);
      expect(find.text('Chat'), findsNothing);
      expect(Hive.box<Chatroom>('chatroomsBox').isEmpty, isTrue);
    },
  );
  testWidgets('failed leave retains the room for retry', (t) async {
    failLeave = true;
    await showList(t);
    await t.tap(find.widgetWithText(TextButton, 'Leave'));
    await t.pump(const Duration(milliseconds: 350));
    await t.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 150)),
    );
    await t.pumpAndSettle();
    expect(deletes, 1);
    expect(left, isFalse);
    expect(find.text('Chat'), findsOneWidget);
    expect(Hive.box<Chatroom>('chatroomsBox').length, 1);
  });
  testWidgets('pin and mute save on the server and update the cached row', (
    t,
  ) async {
    await showList(t, openLeave: false);
    await t.tap(find.widgetWithText(FilledButton, 'Pin'));
    await t.pump(const Duration(milliseconds: 350));
    await t.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 150)),
    );
    await t.pumpAndSettle();
    expect(pinned, isTrue);
    expect(Hive.box<Chatroom>('chatroomsBox').values.single.isPinned, isTrue);
    await t.drag(find.text('Chat'), const Offset(-180, 0));
    await t.pumpAndSettle();
    expect(find.text('Unpin'), findsOneWidget);
    await t.tap(find.widgetWithText(FilledButton, 'Mute'));
    await t.pump(const Duration(milliseconds: 350));
    await t.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 150)),
    );
    await t.pumpAndSettle();
    expect(patches, 2);
    expect(muted, isTrue);
    expect(Hive.box<Chatroom>('chatroomsBox').values.single.isMuted, isTrue);
  });
}
