import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/providers/notification_provider.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/hive_service.dart';
import 'package:lidytalk/services/sound_effect_service.dart';
import 'package:provider/provider.dart';

String _fakeJwt({required Duration offsetFromNow}) {
  final exp =
      DateTime.now().add(offsetFromNow).millisecondsSinceEpoch ~/ 1000;
  final header = base64Url.encode(utf8.encode('{"alg":"HS256","typ":"JWT"}'));
  final payload = base64Url.encode(utf8.encode('{"sub":"u1","exp":$exp}'));
  return '$header.$payload.sig';
}

class _MockAdapter implements HttpClientAdapter {
  _MockAdapter(this.onFetch);
  final Future<ResponseBody> Function(RequestOptions options) onFetch;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) => onFetch(options);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;
  late List<Interceptor> savedInterceptors;
  late HttpClientAdapter savedAdapter;

  setUp(() async {
    tempDir = await Directory.systemTemp.createTemp('lidytalk_audit_test_');
    Hive.init(tempDir.path);
    await Hive.openBox<String>('authBox');
    await Hive.openBox<UserProfile>('profileBox');
    final dio = AuthService().dio;
    savedInterceptors = List<Interceptor>.of(dio.interceptors);
    savedAdapter = dio.httpClientAdapter;
  });

  tearDown(() async {
    final authService = AuthService();
    authService.refreshRunnerForTest = null;
    authService.dio.interceptors
      ..clear()
      ..addAll(savedInterceptors);
    authService.dio.httpClientAdapter = savedAdapter;
    await Hive.close();
    if (tempDir.existsSync()) {
      await tempDir.delete(recursive: true);
    }
  });

  testWidgets(
    'NotificationProvider initializes and fetches inside widget tree without build-phase assertions',
    (tester) async {
      final dio = AuthService().dio;
      dio.interceptors.clear();
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            final data = request.path == '/notifications/count'
                ? {'count': 3}
                : [];
            handler.resolve(
              Response(requestOptions: request, statusCode: 200, data: data),
            );
          },
        ),
      );

      late NotificationProvider providerRef;
      await tester.pumpWidget(
        ChangeNotifierProvider<NotificationProvider>(
          create: (_) {
            providerRef = NotificationProvider();
            return providerRef;
          },
          child: MaterialApp(
            home: Builder(
              builder: (context) {
                final badge = context.watch<NotificationProvider>().badgeCount;
                return Scaffold(body: Text('badge:$badge'));
              },
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(find.text('badge:3'), findsOneWidget);

      final future = providerRef.fetchNotifications();
      await tester.pumpAndSettle();
      await future;
      expect(tester.takeException(), isNull);
    },
  );

  test(
    'SoundEffectService ignores missing notification assets without throwing',
    () async {
      final sound = SoundEffectService();
      sound.resetAssetCacheForTest();
      sound.soundEnabled = true;

      await sound.playMessageNotification(messageId: 'msg-1');
      await sound.playSnackbarNotification();
      // Calling again hits the cached missing-asset flag.
      await sound.playMessageNotification(messageId: 'msg-2');
    },
  );

  test(
    'AuthService coalesces concurrent expired-token refreshes and never deadlocks on failure',
    () async {
      await HiveService().saveTokens(
        _fakeJwt(offsetFromNow: const Duration(minutes: -10)),
        'refresh-token-1',
      );

      final authService = AuthService();
      var callCount = 0;
      final gate = Completer<String?>();
      authService.refreshRunnerForTest = () {
        callCount++;
        return gate.future;
      };

      final f1 = authService.getValidAccessToken();
      final f2 = authService.refreshToken();
      gate.complete('fresh-token-1');

      final results = await Future.wait([f1, f2]);
      expect(callCount, 1);
      expect(results, ['fresh-token-1', 'fresh-token-1']);

      // Now verify failure resolves both concurrent waiters to null without hanging,
      // and resets state so a later refresh runs again.
      var failCalls = 0;
      final failGate = Completer<String?>();
      authService.refreshRunnerForTest = () {
        failCalls++;
        return failGate.future;
      };

      final failFuture1 = authService.getValidAccessToken();
      final failFuture2 = authService.getValidAccessToken();
      failGate.complete(null);

      final failResults = await Future.wait([
        failFuture1,
        failFuture2,
      ]).timeout(const Duration(seconds: 2));
      expect(failCalls, 1);
      expect(failResults, [null, null]);

      authService.refreshRunnerForTest = () async {
        failCalls++;
        return 'recovered-token';
      };
      expect(await authService.getValidAccessToken(), 'recovered-token');
      expect(failCalls, 2);
    },
  );

  test(
    'AuthService 401 interceptor skips refresh without Authorization header and retries once with token',
    () async {
      final authService = AuthService();
      var refreshCalls = 0;
      authService.refreshRunnerForTest = () async {
        refreshCalls++;
        return 'refreshed-jwt';
      };

      final seenAuthHeaders = <String?>[];
      authService.dio.httpClientAdapter = _MockAdapter((options) async {
        final authHeader = options.headers['Authorization'] as String?;
        seenAuthHeaders.add(authHeader);
        if (authHeader == 'Bearer refreshed-jwt') {
          return ResponseBody.fromString(
            '{"ok":true}',
            200,
            headers: {
              Headers.contentTypeHeader: [Headers.jsonContentType],
            },
          );
        }
        return ResponseBody.fromString(
          '{"message":"Unauthorized"}',
          401,
          headers: {
            Headers.contentTypeHeader: [Headers.jsonContentType],
          },
        );
      });

      // 1. Without stored token -> no Authorization header -> no refresh attempt
      await expectLater(
        () => authService.dio.get('/chatrooms'),
        throwsA(isA<DioException>()),
      );
      expect(refreshCalls, 0);
      expect(seenAuthHeaders, [null]);

      // 2. With stored token -> 401 triggers refresh once and retries with new Bearer token
      await HiveService().saveTokens('stale-jwt', 'refresh-jwt');
      final response = await authService.dio.get('/chatrooms');
      expect(response.statusCode, 200);
      expect(refreshCalls, 1);
      expect(seenAuthHeaders, [null, 'Bearer stale-jwt', 'Bearer refreshed-jwt']);
    },
  );
}
