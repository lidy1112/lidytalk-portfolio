import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_contacts/flutter_contacts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/screens/contacts/add_from_contacts_screen.dart';
import 'package:lidytalk/services/auth_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('github.com/QuisApp/flutter_contacts');

  testWidgets('top Add All button imports only contacts with phone numbers', (
    tester,
  ) async {
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(channel, (call) async {
      if (call.method == 'requestPermission') return true;
      if (call.method == 'select') {
        return [
          Contact(
            id: 'alice',
            displayName: 'Alice',
            phones: [Phone('01012345678')],
          ).toJson(),
          Contact(id: 'bob', displayName: 'Bob', phones: []).toJson(),
        ];
      }
      return null;
    });
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));

    final dio = AuthService().dio;
    dio.interceptors.clear();
    final imported = <Map<String, dynamic>>[];
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          expect(request.path, '/friends');
          imported.addAll(
            List<Map<String, dynamic>>.from(request.data['friends']),
          );
          handler.resolve(
            Response(
              requestOptions: request,
              statusCode: 201,
              data: [
                {'id': 'added-friend'},
              ],
            ),
          );
        },
      ),
    );
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('en'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: const AddFromContactsScreen(),
      ),
    );
    await tester.pumpAndSettle();
    final action = find.widgetWithText(TextButton, 'Add All');
    expect(action, findsOneWidget);
    await tester.tap(action);
    await tester.pumpAndSettle();
    expect(imported, [
      {
        'name': 'Alice',
        'phones': ['01012345678'],
      },
    ]);
  });
}
