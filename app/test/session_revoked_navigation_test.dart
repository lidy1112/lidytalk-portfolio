import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:lidytalk/config/app_navigation.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/providers/auth_provider.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;

  setUp(() async {
    tempDir = await Directory.systemTemp.createTemp('lidytalk_auth_test_');
    Hive.init(tempDir.path);
    await Hive.openBox<String>('authBox');
    await Hive.openBox<UserProfile>('profileBox');
  });

  tearDown(() async {
    await Hive.close();
    if (tempDir.existsSync()) {
      await tempDir.delete(recursive: true);
    }
  });

  testWidgets('forceLogout navigates to /login via navigatorKey without setContext', (
    tester,
  ) async {
    final provider = AuthProvider();
    await tester.pumpWidget(
      MaterialApp(
        navigatorKey: navigatorKey,
        routes: {
          '/': (context) => const Scaffold(body: Text('MainScreen')),
          '/login': (context) => const Scaffold(body: Text('LoginScreen')),
        },
        initialRoute: '/',
      ),
    );

    expect(find.text('MainScreen'), findsOneWidget);

    await provider.forceLogout('SESSION_REPLACED');
    await tester.pumpAndSettle();

    expect(provider.status, AuthStatus.unauthenticated);
    expect(provider.consumeSessionNotice(), 'sessionReplacedNotice');
    expect(find.text('LoginScreen'), findsOneWidget);
    provider.dispose();
  });
}
