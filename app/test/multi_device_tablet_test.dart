import 'dart:convert';
import 'dart:io';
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
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/providers/notification_provider.dart';
import 'package:lidytalk/screens/auth/login_screen.dart';
import 'package:lidytalk/screens/main/main_screen.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/hive_service.dart';
import 'package:lidytalk/utils/device_platform.dart';

class _QuietNotifications extends NotificationProvider {
  @override
  Future<void> fetchAndUpdateBadgeCount() async {}

  @override
  Future<void> fetchNotifications() async {}
}

class _MockAdapter implements HttpClientAdapter {
  _MockAdapter(this.handler);

  final ResponseBody Function(RequestOptions options) handler;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    return handler(options);
  }

  @override
  void close({bool force = false}) {}
}

ResponseBody _jsonResponse(Object? data, {int statusCode = 200}) {
  return ResponseBody.fromString(
    jsonEncode(data),
    statusCode,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory hiveDir;

  setUpAll(() async {
    hiveDir = await Directory.systemTemp.createTemp('lidytalk-multi-test-');
    Hive.init(hiveDir.path);
    if (!Hive.isAdapterRegistered(0)) Hive.registerAdapter(UserProfileAdapter());
    if (!Hive.isAdapterRegistered(1)) Hive.registerAdapter(ChatMessageAdapter());
    if (!Hive.isAdapterRegistered(2)) Hive.registerAdapter(FriendAdapter());
    if (!Hive.isAdapterRegistered(3)) Hive.registerAdapter(ChatroomParticipantAdapter());
    if (!Hive.isAdapterRegistered(4)) Hive.registerAdapter(ChatroomAdapter());
    await HiveService().openBoxes();
  });

  tearDownAll(() async {
    await Hive.close();
    if (await hiveDir.exists()) {
      await hiveDir.delete(recursive: true);
    }
  });

  tearDown(() async {
    DevicePlatform.debugDeviceTypeOverride = null;
    await HiveService().deleteTokens();
    await HiveService().deleteUserProfile();
  });

  test('DevicePlatform resolves desktop platform and safe ad unit id', () {
    if (Platform.isMacOS) {
      expect(DevicePlatform.currentDeviceType(), 'macos');
      expect(DevicePlatform.isDesktop, isTrue);
      expect(DevicePlatform.isMobile, isFalse);
      expect(DevicePlatform.bannerAdUnitId(), '');
    }

    DevicePlatform.debugDeviceTypeOverride = 'tablet';
    expect(DevicePlatform.currentDeviceType(), 'tablet');
    DevicePlatform.debugDeviceTypeOverride = 'windows';
    expect(DevicePlatform.currentDeviceType(), 'windows');
  });

  test('AuthService sends deviceType on login and triggers forceLogout on SESSION_REPLACED', () async {
    final auth = AuthService();
    final dio = auth.dio;
    final originalAdapter = dio.httpClientAdapter;
    final capturedPayloads = <Map<String, dynamic>>[];

    dio.httpClientAdapter = _MockAdapter((options) {
      if (options.data is Map) {
        capturedPayloads.add(Map<String, dynamic>.from(options.data));
      }
      if (options.path == '/auth/login') {
        return _jsonResponse({
          'accessToken': 'acc-token',
          'refreshToken': 'ref-token',
        });
      }
      if (options.path == '/users/me/profile') {
        return _jsonResponse({'message': 'SESSION_REPLACED'}, statusCode: 401);
      }
      return _jsonResponse([]);
    });

    final prevHandler = auth.onSessionRevoked;
    final provider = AuthProvider();
    addTearDown(() async {
      provider.dispose();
      auth.onSessionRevoked = prevHandler;
      dio.httpClientAdapter = originalAdapter;
    });

    final ok = await auth.login('user@lidytalk.com', 'pass123');
    expect(ok, isTrue);
    expect(
      capturedPayloads.first['deviceType'],
      DevicePlatform.currentDeviceType(),
    );

    // Calling a protected endpoint that responds with 401 SESSION_REPLACED
    // must automatically revoke local auth state through AuthService interceptor.
    try {
      await auth.getUserProfile();
    } catch (_) {}
    for (var i = 0; i < 50 && provider.status != AuthStatus.unauthenticated; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 10));
    }

    expect(provider.status, AuthStatus.unauthenticated);
    expect(provider.consumeSessionNotice(), 'sessionReplacedNotice');
    expect(provider.consumeSessionNotice(), isNull);
  });

  test('AuthService preserves non-401 error message instead of masking as invalid credentials', () async {
    final auth = AuthService();
    final dio = auth.dio;
    final originalAdapter = dio.httpClientAdapter;
    dio.httpClientAdapter = _MockAdapter((options) {
      return _jsonResponse({'message': 'Database offline'}, statusCode: 500);
    });

    final provider = AuthProvider();
    addTearDown(() {
      provider.dispose();
      dio.httpClientAdapter = originalAdapter;
    });

    final ok = await provider.login('user@lidytalk.com', 'password123');
    expect(ok, isFalse);
    expect(provider.errorMessage, contains('500'));
    expect(provider.errorMessage, contains('Database offline'));
  });

  testWidgets('MainScreen switches between BottomNavigationBar on phone and NavigationRail split-view on tablet/desktop', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});

    final dio = AuthService().dio;
    final originalAdapter = dio.httpClientAdapter;
    dio.httpClientAdapter = _MockAdapter((options) {
      if (options.path == '/users/me/unread-count') {
        return _jsonResponse({'count': 0});
      }
      if (options.path == '/friends') {
        return _jsonResponse({'updated': <dynamic>[], 'deletedIds': <dynamic>[]});
      }
      return _jsonResponse(<dynamic>[]);
    });

    addTearDown(() async {
      dio.httpClientAdapter = originalAdapter;
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    Widget buildApp() => MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthProvider()),
        ChangeNotifierProvider<NotificationProvider>(
          create: (_) => _QuietNotifications(),
        ),
        ChangeNotifierProvider(create: (_) => LocaleProvider()),
      ],
      child: MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: const MainScreen(),
      ),
    );

    // 1. Phone layout (390x844)
    tester.view.devicePixelRatio = 1.0;
    tester.view.physicalSize = const Size(390, 844);
    await tester.pumpWidget(buildApp());
    await tester.pump(const Duration(milliseconds: 200));
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.byType(BottomNavigationBar), findsOneWidget);
    expect(find.byType(NavigationRail), findsNothing);

    // 2. Tablet/Desktop split layout (1100x800)
    tester.view.physicalSize = const Size(1100, 800);
    await tester.pump(const Duration(milliseconds: 200));
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.byType(NavigationRail), findsOneWidget);
    expect(find.byType(BottomNavigationBar), findsNothing);
    expect(find.byType(VerticalDivider), findsNWidgets(2));
  });

  testWidgets('LoginScreen constrains form width on wide desktop viewports', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    tester.view.devicePixelRatio = 1.0;
    tester.view.physicalSize = const Size(1200, 800);
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(
      MultiProvider(
        providers: [
          ChangeNotifierProvider(create: (_) => AuthProvider()),
          ChangeNotifierProvider(create: (_) => LocaleProvider()),
        ],
        child: MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: const LoginScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final formSize = tester.getSize(find.byType(Form));
    expect(formSize.width, lessThanOrEqualTo(DevicePlatform.formMaxWidth));

    // Social login buttons remain visible on wide desktop / Windows viewports
    DevicePlatform.debugDeviceTypeOverride = 'windows';
    expect(find.text('Continue with Google'), findsOneWidget);
    expect(find.text('Continue with Apple'), findsOneWidget);
  });
}
