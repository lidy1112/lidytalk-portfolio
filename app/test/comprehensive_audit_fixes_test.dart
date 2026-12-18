import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:lidytalk/models/chatroom.dart';
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/providers/notification_provider.dart';
import 'package:lidytalk/providers/subscription_provider.dart';
import 'package:lidytalk/screens/chat/widgets/video_attachment_thumbnail.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/hive_service.dart';
import 'package:lidytalk/services/notification_service.dart';
import 'package:lidytalk/services/subscription_service.dart';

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

class _StubSubscriptionService extends SubscriptionService {
  _StubSubscriptionService(this.controller)
    : super(inAppPurchase: null, authService: null);

  final StreamController<List<PurchaseDetails>> controller;

  @override
  Stream<List<PurchaseDetails>> get purchaseStream => controller.stream;

  @override
  Future<bool> isStoreAvailable() async => true;

  @override
  Future<List<ProductDetails>> loadProducts() async => const [];
}

String _validJwt() {
  final exp =
      DateTime.now().add(const Duration(minutes: 30)).millisecondsSinceEpoch ~/
      1000;
  final header = base64Url.encode(utf8.encode('{"alg":"HS256","typ":"JWT"}'));
  final payload = base64Url.encode(utf8.encode('{"sub":"u1","exp":$exp}'));
  return '$header.$payload.sig';
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;
  late List<Interceptor> savedInterceptors;
  late HttpClientAdapter savedAdapter;

  setUp(() async {
    tempDir = await Directory.systemTemp.createTemp('lidytalk_comprehensive_');
    Hive.init(tempDir.path);
    final friendAdapter = FriendAdapter();
    if (!Hive.isAdapterRegistered(friendAdapter.typeId)) {
      Hive.registerAdapter(friendAdapter);
    }
    final chatroomAdapter = ChatroomAdapter();
    if (!Hive.isAdapterRegistered(chatroomAdapter.typeId)) {
      Hive.registerAdapter(chatroomAdapter);
    }
    await Hive.openBox<String>('authBox');
    await Hive.openBox<UserProfile>('profileBox');
    await Hive.openBox<Friend>('friendsBox');
    await Hive.openBox<Chatroom>('chatroomsBox');

    final authService = AuthService();
    savedInterceptors = List<Interceptor>.of(authService.dio.interceptors);
    savedAdapter = authService.dio.httpClientAdapter;
  });

  tearDown(() async {
    final authService = AuthService();
    authService.refreshRunnerForTest = null;
    authService.onSessionRevoked = null;
    authService.dio.interceptors
      ..clear()
      ..addAll(savedInterceptors);
    authService.dio.httpClientAdapter = savedAdapter;
    await Hive.close();
    if (tempDir.existsSync()) {
      await tempDir.delete(recursive: true);
    }
  });

  test(
    'saveFriendSnapshot persists favorite/block state and logout sends /auth/logout with token before clearing caches',
    () async {
      final authService = AuthService();
      final hiveService = HiveService();
      final jwt = _validJwt();
      await hiveService.saveTokens(jwt, 'refresh-1');

      final friend = Friend(
        id: 'friend-1',
        nickname: 'Kim',
        phones: ['01012345678'],
        linkedUserId: 'user-kim',
        isFavorite: false,
        isBlocked: false,
      );
      await authService.saveFriendSnapshot(
        friend.copyWith(isFavorite: true, isBlocked: true),
      );
      await hiveService.replaceChatrooms([Chatroom(id: 'room-1', participants: [])]);

      final savedFriends = await hiveService.getFriends();
      expect(savedFriends.single.isFavorite, isTrue);
      expect(savedFriends.single.isBlocked, isTrue);

      String? logoutAuthHeader;
      String? logoutPath;
      authService.dio.httpClientAdapter = _MockAdapter((options) async {
        logoutPath = options.path;
        logoutAuthHeader = options.headers['Authorization'] as String?;
        return ResponseBody.fromString('{}', 200);
      });

      await authService.logout();

      expect(logoutPath, '/auth/logout');
      expect(logoutAuthHeader, 'Bearer $jwt');
      expect(await hiveService.getAccessToken(), isNull);
      expect(await hiveService.getRefreshToken(), isNull);
      expect(await hiveService.getFriends(), isEmpty);
      expect(await hiveService.getChatrooms(), isEmpty);
    },
  );

  test(
    '401 interceptor exempts change-password/social-link and preserves 401 on FormData',
    () async {
      final authService = AuthService();
      await HiveService().saveTokens(_validJwt(), 'refresh-1');

      var refreshCalls = 0;
      authService.refreshRunnerForTest = () async {
        refreshCalls++;
        return 'new-token';
      };
      var revokedCount = 0;
      authService.onSessionRevoked = (_) => revokedCount++;

      authService.dio.httpClientAdapter = _MockAdapter((options) async {
        return ResponseBody.fromString(
          '{"message":"Wrong password"}',
          401,
          headers: {
            Headers.contentTypeHeader: [Headers.jsonContentType],
          },
        );
      });

      await expectLater(
        () => authService.dio.patch(
          '/auth/change-password',
          data: {'currentPassword': 'bad', 'newPassword': 'good'},
        ),
        throwsA(
          isA<DioException>().having(
            (e) => e.response?.statusCode,
            'statusCode',
            401,
          ),
        ),
      );
      await expectLater(
        () => authService.dio.post('/auth/social/link', data: {'idToken': 'x'}),
        throwsA(
          isA<DioException>().having(
            (e) => e.response?.statusCode,
            'statusCode',
            401,
          ),
        ),
      );
      expect(refreshCalls, 0);
      expect(revokedCount, 0);

      // Multipart FormData receiving 401 propagates 401 instead of fake 500
      final formData = FormData.fromMap({'name': 'avatar'});
      await expectLater(
        () => authService.dio.post('/users/me/profile-image', data: formData),
        throwsA(
          isA<DioException>().having(
            (e) => e.response?.statusCode,
            'statusCode',
            401,
          ),
        ),
      );
      expect(refreshCalls, 1);
    },
  );

  test(
    'addFriendByUserId captures 400/404 status & message while returning null',
    () async {
      final authService = AuthService();
      authService.dio.interceptors.clear();
      var nextStatus = 400;
      var nextMsg = 'You cannot add yourself as a friend.';

      authService.dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            handler.reject(
              DioException(
                requestOptions: options,
                response: Response(
                  requestOptions: options,
                  statusCode: nextStatus,
                  data: {'message': nextMsg},
                ),
                type: DioExceptionType.badResponse,
              ),
            );
          },
        ),
      );

      expect(await authService.addFriendByUserId('me'), isNull);
      expect(authService.lastAddFriendStatusCode, 400);
      expect(
        authService.lastAddFriendErrorMessage,
        'You cannot add yourself as a friend.',
      );

      nextStatus = 404;
      nextMsg = 'User not found';
      expect(await authService.addFriendById('missing'), isNull);
      expect(authService.lastAddFriendStatusCode, 404);
      expect(authService.lastAddFriendErrorMessage, 'User not found');
    },
  );

  test(
    'NotificationService.getNotifications rethrows errors and NotificationProvider.resetForLogout clears state',
    () async {
      final authService = AuthService();
      authService.dio.interceptors.clear();
      var shouldFail = true;
      authService.dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            if (shouldFail) {
              handler.reject(
                DioException(
                  requestOptions: options,
                  type: DioExceptionType.connectionTimeout,
                ),
              );
              return;
            }
            if (options.path == '/notifications/count') {
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: {'count': 4},
                ),
              );
            } else {
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: [
                    {
                      'id': 'n1',
                      'title': 'Ping',
                      'body': 'Body',
                      'isRead': false,
                      'createdAt': '2026-12-16T00:00:00.000Z',
                    },
                  ],
                ),
              );
            }
          },
        ),
      );

      await expectLater(
        () => NotificationService().getNotifications(),
        throwsA(isA<DioException>()),
      );

      shouldFail = false;
      final provider = NotificationProvider();
      await provider.fetchNotifications();
      await provider.fetchAndUpdateBadgeCount();
      expect(provider.notifications, hasLength(1));
      expect(provider.badgeCount, 4);

      provider.resetForLogout();
      expect(provider.notifications, isEmpty);
      expect(provider.badgeCount, 0);
      expect(provider.localUnreadCount, 0);
      expect(provider.errorMessage, isNull);
      provider.dispose();
    },
  );

  test('SubscriptionProvider.clearLastVerifiedEvent resets event after consumption', () async {
    final controller = StreamController<List<PurchaseDetails>>.broadcast();
    final provider = SubscriptionProvider(
      service: _StubSubscriptionService(controller),
    );
    provider.clearLastVerifiedEvent();
    expect(provider.lastVerifiedEvent, isNull);
    provider.dispose();
    await controller.close();
  });

  testWidgets('VideoAttachmentThumbnail renders cleanly for local non-HTTP video paths', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: VideoAttachmentThumbnail(
            videoUrl: '/tmp/nonexistent_local_clip.mp4',
          ),
        ),
      ),
    );
    await tester.pump();
    expect(tester.takeException(), isNull);
    expect(find.byType(VideoAttachmentThumbnail), findsOneWidget);
    expect(find.byType(ColoredBox), findsWidgets);
  });
}
