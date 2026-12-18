import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/chatroom.dart';
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/providers/subscription_provider.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/hive_service.dart';
import 'package:lidytalk/services/mobile_ads_service.dart';
import 'package:lidytalk/services/settings_service.dart';
import 'package:lidytalk/services/socket_service.dart';
import 'package:lidytalk/services/subscription_service.dart';
import 'package:lidytalk/services/video_call_service.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/utils/manual_localizations.dart';
import 'package:lidytalk/utils/subscription_labels.dart';
import 'package:lidytalk/widgets/app_lock_gate.dart';
import 'package:lidytalk/widgets/pro_upgrade_sheet.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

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

String _fakeJwt(Duration expOffset) {
  final exp =
      DateTime.now().add(expOffset).millisecondsSinceEpoch ~/ 1000;
  final header = base64Url.encode(utf8.encode('{"alg":"HS256","typ":"JWT"}'));
  final payload = base64Url.encode(utf8.encode('{"sub":"u1","exp":$exp}'));
  return '$header.$payload.sig';
}

class _UnavailableStoreService extends SubscriptionService {
  _UnavailableStoreService(this.controller)
    : super(inAppPurchase: null, authService: null);

  final StreamController<List<PurchaseDetails>> controller;

  @override
  Stream<List<PurchaseDetails>> get purchaseStream => controller.stream;

  @override
  Future<bool> isStoreAvailable() async => false;

  @override
  Future<List<ProductDetails>> loadProducts() async => const [];
}

class _ExpiredRestoreService extends SubscriptionService {
  _ExpiredRestoreService(this.controller)
    : super(inAppPurchase: null, authService: null);

  final StreamController<List<PurchaseDetails>> controller;

  @override
  Stream<List<PurchaseDetails>> get purchaseStream => controller.stream;

  @override
  Future<bool> isStoreAvailable() async => true;

  @override
  Future<List<ProductDetails>> loadProducts() async => const [];

  @override
  Future<void> completePurchase(PurchaseDetails purchase) async {}

  @override
  Future<SubscriptionStatusDto> verifyPurchase({
    required PurchaseDetails purchase,
    required bool isRestore,
  }) async {
    return const SubscriptionStatusDto(
      isPro: false,
      proPlan: null,
      proPlatform: null,
      proExpiresAt: null,
      proAutoRenew: false,
      autoTranslateEnabled: false,
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory hiveDir;

  setUpAll(() async {
    hiveDir = await Directory.systemTemp.createTemp('lidytalk-release-fixes-');
    Hive.init(hiveDir.path);
    if (!Hive.isAdapterRegistered(0)) Hive.registerAdapter(UserProfileAdapter());
    if (!Hive.isAdapterRegistered(1)) Hive.registerAdapter(ChatMessageAdapter());
    if (!Hive.isAdapterRegistered(2)) Hive.registerAdapter(FriendAdapter());
    if (!Hive.isAdapterRegistered(3)) {
      Hive.registerAdapter(ChatroomParticipantAdapter());
    }
    if (!Hive.isAdapterRegistered(4)) Hive.registerAdapter(ChatroomAdapter());
    await HiveService().openBoxes();
  });

  tearDownAll(() async {
    await Hive.close();
    if (await hiveDir.exists()) {
      await hiveDir.delete(recursive: true);
    }
  });

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    MobileAdsService.resetForTest();
  });

  tearDown(() async {
    await HiveService().deleteTokens();
    while (VideoCallService().isInCall) {
      VideoCallService().markCallEnded();
    }
  });

  test(
    'AuthService.changePassword distinguishes expired session vs wrong current password',
    () async {
      final auth = AuthService();
      final dio = auth.dio;
      final originalAdapter = dio.httpClientAdapter;
      addTearDown(() => dio.httpClientAdapter = originalAdapter);

      // 1) Expired access token where refresh fails returns SESSION_EXPIRED without throwing.
      await HiveService().saveTokens(
        _fakeJwt(const Duration(minutes: -10)),
        'expired-refresh-token',
      );
      final expiredResult = await auth.changePassword(
        currentPassword: 'old',
        newPassword: 'NewPassword1!',
      );
      expect(expiredResult, 'SESSION_EXPIRED');

      // 2) Valid access token + 401 mentioning current password -> WRONG_CURRENT_PASSWORD
      await HiveService().saveTokens(
        _fakeJwt(const Duration(minutes: 15)),
        'valid-refresh-token',
      );
      var returnSessionExpired = false;
      dio.httpClientAdapter = _MockAdapter((options) {
        if (options.path == '/auth/change-password') {
          if (returnSessionExpired) {
            return _jsonResponse({'message': 'Unauthorized'}, statusCode: 401);
          }
          return _jsonResponse(
            {'message': 'Current password is incorrect.'},
            statusCode: 401,
          );
        }
        return _jsonResponse({});
      });

      final wrongPwResult = await auth.changePassword(
        currentPassword: 'old',
        newPassword: 'NewPassword1!',
      );
      expect(wrongPwResult, 'WRONG_CURRENT_PASSWORD');

      // 3) Valid access token + bare 401 Unauthorized -> SESSION_EXPIRED
      returnSessionExpired = true;
      final sessionExpiredResult = await auth.changePassword(
        currentPassword: 'old',
        newPassword: 'NewPassword1!',
      );
      expect(sessionExpiredResult, 'SESSION_EXPIRED');
    },
  );

  test(
    'SocketService resetStreamControllers recreates all streams cleanly after disposeStreams',
    () async {
      final socketService = SocketService();
      socketService.disposeStreams();
      socketService.resetStreamControllers();

      final subs = <StreamSubscription<dynamic>>[
        socketService.connectionStatusStream.listen((_) {}),
        socketService.reconnectingStatusStream.listen((_) {}),
        socketService.messageStream.listen((_) {}),
        socketService.typingStream.listen((_) {}),
        socketService.readReceiptStream.listen((_) {}),
        socketService.roomRenamedStream.listen((_) {}),
        socketService.roomPinChangedStream.listen((_) {}),
        socketService.sessionRevokedStream.listen((_) {}),
        socketService.callEventStream.listen((_) {}),
        socketService.friendJoinedStream.listen((_) {}),
      ];
      for (final sub in subs) {
        await sub.cancel();
      }
    },
  );

  test(
    'SubscriptionService omits packageName on Apple purchase verification',
    () async {
      final auth = AuthService();
      final dio = auth.dio;
      final originalAdapter = dio.httpClientAdapter;
      addTearDown(() => dio.httpClientAdapter = originalAdapter);

      Map<String, dynamic>? capturedBody;
      dio.httpClientAdapter = _MockAdapter((options) {
        if (options.path == '/subscriptions/verify') {
          capturedBody = Map<String, dynamic>.from(options.data as Map);
          return _jsonResponse({
            'isPro': true,
            'proPlan': AppConfig.proYearlyProductId,
            'proPlatform': 'apple',
            'proExpiresAt': '2027-12-31T00:00:00.000Z',
            'proAutoRenew': true,
            'autoTranslateEnabled': true,
          });
        }
        return _jsonResponse({});
      });

      final service = SubscriptionService(authService: auth);
      final purchase = PurchaseDetails(
        productID: AppConfig.proYearlyProductId,
        purchaseID: 'tx_apple_1',
        verificationData: PurchaseVerificationData(
          localVerificationData: 'jws_local',
          serverVerificationData: 'jws_server',
          source: 'app_store',
        ),
        transactionDate: '1734000000000',
        status: PurchaseStatus.purchased,
      );

      final dto = await service.verifyPurchase(
        purchase: purchase,
        isRestore: false,
      );
      expect(dto.isPro, isTrue);
      expect(capturedBody?['store'], 'apple');
      expect(capturedBody?.containsKey('packageName'), isFalse);
    },
  );

  testWidgets(
    'ProUpgradeSheet hides USD fallback prices & trial badge when store is unavailable',
    (tester) async {
      final controller = StreamController<List<PurchaseDetails>>.broadcast();
      final service = _UnavailableStoreService(controller);
      final provider = SubscriptionProvider(service: service);

      await tester.pumpWidget(
        ChangeNotifierProvider<SubscriptionProvider>.value(
          value: provider,
          child: const MaterialApp(
            locale: Locale('en'),
            supportedLocales: AppLocalizations.supportedLocales,
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            home: Scaffold(body: ProUpgradeSheet()),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('--'), findsNWidgets(2));
      expect(find.textContaining('\$1.99'), findsNothing);
      expect(find.textContaining('\$14.99'), findsNothing);
      expect(
        find.text(
          SubscriptionLabels.text(
            tester.element(find.byType(ProUpgradeSheet)),
            'proTrialBadge',
          ),
        ),
        findsNothing,
      );
      expect(
        find.text(
          SubscriptionLabels.text(
            tester.element(find.byType(ProUpgradeSheet)),
            'proStoreUnavailable',
          ),
        ),
        findsOneWidget,
      );

      provider.dispose();
      await controller.close();
    },
  );

  test(
    'SubscriptionProvider treats expired restored purchase as proNothingToRestore',
    () async {
      final controller = StreamController<List<PurchaseDetails>>.broadcast();
      final service = _ExpiredRestoreService(controller);
      final provider = SubscriptionProvider(service: service);

      controller.add([
        PurchaseDetails(
          productID: AppConfig.proMonthlyProductId,
          purchaseID: 'tx_expired',
          verificationData: PurchaseVerificationData(
            localVerificationData: 'expired',
            serverVerificationData: 'expired',
            source: 'app_store',
          ),
          transactionDate: '1700000000000',
          status: PurchaseStatus.restored,
        ),
      ]);
      await Future<void>.delayed(const Duration(milliseconds: 20));

      expect(provider.isPro, isFalse);
      expect(provider.lastVerifiedEvent, isNull);
      expect(provider.errorCode, 'proNothingToRestore');

      provider.dispose();
      await controller.close();
    },
  );

  testWidgets(
    'AppLockGate skips re-lock during active call and enforces PopScope when locked',
    (tester) async {
      final settings = SettingsService();
      await settings.setAppLockPin('1234');

      await tester.pumpWidget(
        MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: AppLockGate(
            settingsService: settings,
            child: const Scaffold(body: Text('Unlocked Content')),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Unlock initially
      expect(find.byType(PopScope), findsOneWidget);
      for (final digit in ['1', '2', '3', '4']) {
        await tester.tap(find.widgetWithText(OutlinedButton, digit));
        await tester.pump();
      }
      await tester.pumpAndSettle();
      expect(find.text('Unlocked Content'), findsOneWidget);

      var now = DateTime(2026, 12, 16, 12, 0, 0);
      AppLockGate.nowProvider = () => now;
      addTearDown(() => AppLockGate.nowProvider = DateTime.now);

      // Pause/resume during an active call should NOT lock.
      VideoCallService().markCallStarted();
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      now = now.add(const Duration(seconds: 5));
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();
      expect(find.text('Enter 4-digit PIN'), findsNothing);

      // Wait >3s outside a call -> re-locks cleanly.
      VideoCallService().markCallEnded();
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      now = now.add(const Duration(seconds: 5));
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();
      expect(find.text('Enter 4-digit PIN'), findsOneWidget);
    },
  );

  test(
    'SettingsService reverts hideNotificationPreview when remote PATCH fails',
    () async {
      final auth = AuthService();
      final dio = auth.dio;
      final originalAdapter = dio.httpClientAdapter;
      addTearDown(() => dio.httpClientAdapter = originalAdapter);

      dio.httpClientAdapter = _MockAdapter((options) {
        if (options.path == '/users/me/notification-privacy') {
          return _jsonResponse({'message': 'Server Error'}, statusCode: 500);
        }
        return _jsonResponse({});
      });

      final settings = SettingsService();
      expect(await settings.getHideNotificationPreview(), isFalse);
      final saved = await settings.setHideNotificationPreview(true);
      expect(saved, isFalse);
      expect(await settings.getHideNotificationPreview(), isFalse);
    },
  );

  testWidgets(
    'ManualLocalizations and FeatureLabels localize ja, zh, th, pt, pt_BR, fil',
    (tester) async {
      final expectedTranslate = <Locale, String>{
        const Locale('ja'): '翻訳',
        const Locale('zh'): '翻译',
        const Locale('th'): 'แปล',
        const Locale('pt'): 'Traduzir',
        const Locale('pt', 'BR'): 'Traduzir',
        const Locale('fil'): 'Isalin',
      };

      for (final entry in expectedTranslate.entries) {
        late String translated;
        late String botSaved;
        late String sessionExpired;
        await tester.pumpWidget(
          MaterialApp(
            locale: entry.key,
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: Builder(
              builder: (context) {
                translated = ManualLocalizations.getTranslation(
                  context,
                  'translate',
                );
                botSaved = FeatureLabels.text(
                  context,
                  'botLanguageSaved',
                  args: {'language': 'English'},
                );
                sessionExpired = FeatureLabels.text(
                  context,
                  'sessionExpiredRelogin',
                );
                return const SizedBox.shrink();
              },
            ),
          ),
        );
        expect(translated, entry.value, reason: '${entry.key}');
        expect(botSaved, contains('English'), reason: '${entry.key}');
        expect(
          sessionExpired,
          isNot('Please sign in again to continue.'),
          reason: '${entry.key}',
        );
      }
    },
  );
}
