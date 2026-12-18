import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/providers/notification_provider.dart';
import 'package:lidytalk/screens/notifications/notification_screen.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:provider/provider.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets(
    'opening NotificationScreen preserves unread items until user taps Mark All Read',
    (tester) async {
    final dio = AuthService().dio;
    dio.interceptors.clear();
    var allRead = false;
    final readAllCalls = <String>[];

    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          Object response;
          if (request.path == '/notifications/count') {
            response = {'count': allRead ? 0 : 2};
          } else if (request.path == '/notifications') {
            response = [
              {
                'id': 'n1',
                'title': 'New message',
                'body': 'Hello',
                'isRead': allRead,
                'createdAt': '2026-12-09T10:00:00.000Z',
              },
              {
                'id': 'n2',
                'title': 'Another notification',
                'body': 'Check this',
                'isRead': allRead,
                'createdAt': '2026-12-09T10:01:00.000Z',
              },
            ];
          } else if (request.method == 'PUT' &&
              request.path == '/notifications/read-all') {
            allRead = true;
            readAllCalls.add(request.path);
            response = {};
          } else {
            response = {};
          }
          handler.resolve(
            Response(
              requestOptions: request,
              statusCode: 200,
              data: response,
            ),
          );
        },
      ),
    );

    final notificationProvider = NotificationProvider();
    final authProvider = AuthProvider();
    await tester.pumpAndSettle();
    expect(notificationProvider.badgeCount, 2);

    await tester.pumpWidget(
      MultiProvider(
        providers: [
          ChangeNotifierProvider<AuthProvider>.value(value: authProvider),
          ChangeNotifierProvider<NotificationProvider>.value(
            value: notificationProvider,
          ),
        ],
        child: const MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: NotificationScreen(),
        ),
      ),
    );

    await tester.pumpAndSettle();

    expect(readAllCalls, isEmpty);
    expect(notificationProvider.badgeCount, 2);
    expect(notificationProvider.localUnreadCount, 2);

    await tester.tap(find.byIcon(Icons.done_all));
    await tester.pumpAndSettle();

    expect(readAllCalls, ['/notifications/read-all']);
    expect(notificationProvider.badgeCount, 0);
    expect(notificationProvider.localUnreadCount, 0);

    notificationProvider.dispose();
    authProvider.dispose();
  },
  );
}
