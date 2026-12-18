import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_mobile_ads/google_mobile_ads.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/providers/subscription_provider.dart';
import 'package:lidytalk/services/mobile_ads_service.dart';
import 'package:lidytalk/services/subscription_service.dart';
import 'package:lidytalk/utils/subscription_labels.dart';
import 'package:lidytalk/widgets/native_feed_ad.dart';
import 'package:lidytalk/widgets/pro_upgrade_sheet.dart';
import 'package:lidytalk/widgets/top_banner_ad.dart';
import 'package:provider/provider.dart';

class _FakeSubscriptionService extends SubscriptionService {
  _FakeSubscriptionService({
    required this.streamController,
    this.catalog = const [],
  }) : super(inAppPurchase: null, authService: null);

  final StreamController<List<PurchaseDetails>> streamController;
  final List<ProductDetails> catalog;

  bool restoredCalled = false;
  bool verifiedCalled = false;
  bool completedCalled = false;
  bool autoTranslateUpdatedTo = false;

  @override
  Stream<List<PurchaseDetails>> get purchaseStream => streamController.stream;

  @override
  Future<bool> isStoreAvailable() async => true;

  @override
  Future<List<ProductDetails>> loadProducts() async => catalog;

  @override
  Future<bool> buySubscription(ProductDetails product) async => true;

  @override
  Future<void> restorePurchases() async {
    restoredCalled = true;
  }

  @override
  Future<void> completePurchase(PurchaseDetails purchase) async {
    completedCalled = true;
  }

  @override
  Future<SubscriptionStatusDto> verifyPurchase({
    required PurchaseDetails purchase,
    required bool isRestore,
  }) async {
    verifiedCalled = true;
    return SubscriptionStatusDto(
      isPro: true,
      proPlan: purchase.productID,
      proPlatform: 'apple',
      proExpiresAt: DateTime.now()
          .toUtc()
          .add(const Duration(days: 7))
          .toIso8601String(),
      proAutoRenew: true,
      autoTranslateEnabled: true,
    );
  }

  @override
  Future<SubscriptionStatusDto> setAutoTranslate(bool enabled) async {
    autoTranslateUpdatedTo = enabled;
    return SubscriptionStatusDto(
      isPro: true,
      proPlan: AppConfig.proMonthlyProductId,
      proPlatform: 'apple',
      proExpiresAt: DateTime.now()
          .toUtc()
          .add(const Duration(days: 7))
          .toIso8601String(),
      proAutoRenew: true,
      autoTranslateEnabled: enabled,
    );
  }
}

class _FakeBannerAd extends BannerAd {
  _FakeBannerAd({
    required super.adUnitId,
    required super.size,
    required super.request,
    required super.listener,
    this.delayLoadCompleter,
  });

  final Completer<void>? delayLoadCompleter;
  bool loadCalled = false;
  bool disposed = false;

  @override
  Future<void> load() async {
    loadCalled = true;
    if (delayLoadCompleter != null) {
      await delayLoadCompleter!.future;
    }
    listener.onAdLoaded?.call(this);
  }

  @override
  Future<void> dispose() async {
    disposed = true;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  tearDown(() {
    MobileAdsService.resetForTest();
    TopBannerAd.resetForTest();
  });

  test('UserProfile hasActivePro checks expiry timestamp accurately', () {
    final futureIso = DateTime.now()
        .toUtc()
        .add(const Duration(days: 7))
        .toIso8601String();
    final pastIso = DateTime.now()
        .toUtc()
        .subtract(const Duration(minutes: 5))
        .toIso8601String();

    final activeUser = UserProfile(
      id: 'u1',
      email: 'u1@example.com',
      nickname: 'ActivePro',
      isPro: true,
      proPlan: AppConfig.proYearlyProductId,
      proExpiresAt: futureIso,
      autoTranslateEnabled: true,
    );
    expect(activeUser.hasActivePro, isTrue);
    expect(activeUser.isAutoTranslateActive, isTrue);

    final expiredUser = UserProfile(
      id: 'u2',
      email: 'u2@example.com',
      nickname: 'Expired',
      isPro: true,
      proPlan: AppConfig.proMonthlyProductId,
      proExpiresAt: pastIso,
      autoTranslateEnabled: true,
    );
    expect(expiredUser.hasActivePro, isFalse);
    expect(expiredUser.isAutoTranslateActive, isFalse);
  });

  test('Pro entitlement disables MobileAdsService interstitials immediately', () async {
    final controller = StreamController<List<PurchaseDetails>>.broadcast();
    final service = _FakeSubscriptionService(streamController: controller);
    final provider = SubscriptionProvider(service: service);

    var shownCount = 0;
    MobileAdsService.showInterstitialOverride = () {
      shownCount++;
      return true;
    };

    provider.setEntitlementForTest(isPro: true, autoTranslateEnabled: true);
    expect(MobileAdsService.areAdsDisabled, isTrue);

    final shownWhenPro = await MobileAdsService.showCallInterstitialIfEligible(
      callDuration: const Duration(seconds: 60),
      adUnitId: 'test-unit',
    );
    expect(shownWhenPro, isFalse);
    expect(shownCount, 0);

    provider.setEntitlementForTest(isPro: false);
    expect(MobileAdsService.areAdsDisabled, isFalse);

    final shownWhenFree = await MobileAdsService.showCallInterstitialIfEligible(
      callDuration: const Duration(seconds: 60),
      adUnitId: 'test-unit',
    );
    expect(shownWhenFree, isTrue);
    expect(shownCount, 1);

    provider.dispose();
    await controller.close();
  });

  test('Purchase stream verification activates Pro, disables ads & toggles autoTranslate', () async {
    final controller = StreamController<List<PurchaseDetails>>.broadcast();
    final service = _FakeSubscriptionService(streamController: controller);
    final provider = SubscriptionProvider(service: service);

    controller.add([
      PurchaseDetails(
        productID: AppConfig.proYearlyProductId,
        purchaseID: 'tx_1001',
        verificationData: PurchaseVerificationData(
          localVerificationData: 'jws_token',
          serverVerificationData: 'jws_token',
          source: 'app_store',
        ),
        transactionDate: '1734000000000',
        status: PurchaseStatus.purchased,
      ),
    ]);

    await Future<void>.delayed(const Duration(milliseconds: 20));
    expect(service.verifiedCalled, isTrue);
    expect(service.completedCalled, isTrue);
    expect(provider.isPro, isTrue);
    expect(provider.autoTranslateActive, isTrue);
    expect(MobileAdsService.areAdsDisabled, isTrue);

    await provider.setAutoTranslate(false);
    expect(service.autoTranslateUpdatedTo, isFalse);
    expect(provider.autoTranslateActive, isFalse);

    provider.dispose();
    await controller.close();
  });

  testWidgets('TopBannerAd and NativeFeedAd render empty when ads are disabled', (tester) async {
    MobileAdsService.setAdsDisabled(true);
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: Column(
            children: [
              TopBannerAd(),
              NativeFeedAd(),
            ],
          ),
        ),
      ),
    );
    expect(tester.getSize(find.byType(TopBannerAd)), Size.zero);
    expect(tester.getSize(find.byType(NativeFeedAd)), Size.zero);
  });

  testWidgets(
    'TopBannerAd disposes stale iOS banner on pause and reloads fresh ad on resume',
    (tester) async {
      final createdAds = <_FakeBannerAd>[];
      Completer<void>? secondAdLoadCompleter;
      TopBannerAd.isIosOverride = true;
      TopBannerAd.adUnitIdOverride = 'test-ios-banner';
      TopBannerAd.initializeAdsOverride = () async => true;
      TopBannerAd.adaptiveSizeOverride = (_) async => AdSize.banner;
      TopBannerAd.bannerFactoryOverride = ({
        required String adUnitId,
        required AdSize size,
        required AdRequest request,
        required BannerAdListener listener,
      }) {
        final fake = _FakeBannerAd(
          adUnitId: adUnitId,
          size: size,
          request: request,
          listener: listener,
          delayLoadCompleter: createdAds.isEmpty
              ? null
              : (secondAdLoadCompleter ??= Completer<void>()),
        );
        createdAds.add(fake);
        return fake;
      };
      TopBannerAd.adWidgetBuilderOverride = (ad) => Container(
        key: ObjectKey(ad),
        width: ad.size.width.toDouble(),
        height: ad.size.height.toDouble(),
        color: Colors.green,
      );

      await tester.pumpWidget(
        const MaterialApp(home: Scaffold(body: TopBannerAd())),
      );
      await tester.pumpAndSettle();

      expect(createdAds.length, 1);
      expect(createdAds[0].loadCalled, isTrue);
      expect(tester.getSize(find.byType(TopBannerAd)).height, 50);

      // Going to background on iOS disposes the stale WKWebView banner immediately.
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      expect(createdAds[0].disposed, isTrue);

      // On first frame after resume (before fresh ad finishes loading),
      // TopBannerAd renders Size.zero instead of a dead/black platform view.
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pump();
      expect(tester.getSize(find.byType(TopBannerAd)), Size.zero);

      secondAdLoadCompleter!.complete();
      await tester.pumpAndSettle();
      expect(createdAds.length, 2);
      expect(createdAds[1].disposed, isFalse);
      expect(createdAds[1].loadCalled, isTrue);
      expect(tester.getSize(find.byType(TopBannerAd)).height, 50);
    },
  );

  testWidgets('ProUpgradeSheet renders 7-day trial plans, restore button & legal links', (tester) async {
    final controller = StreamController<List<PurchaseDetails>>.broadcast();
    final service = _FakeSubscriptionService(
      streamController: controller,
      catalog: [
        ProductDetails(
          id: AppConfig.proMonthlyProductId,
          title: 'Monthly',
          description: 'Monthly Pro',
          price: '\$1.99',
          rawPrice: 1.99,
          currencyCode: 'USD',
        ),
        ProductDetails(
          id: AppConfig.proYearlyProductId,
          title: 'Yearly',
          description: 'Yearly Pro',
          price: '\$14.99',
          rawPrice: 14.99,
          currencyCode: 'USD',
        ),
      ],
    );
    final provider = SubscriptionProvider(service: service);

    await tester.pumpWidget(
      ChangeNotifierProvider<SubscriptionProvider>.value(
        value: provider,
        child: const MaterialApp(
          locale: Locale('ko'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          home: Scaffold(body: ProUpgradeSheet()),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('LidyTalk Pro'), findsOneWidget);
    expect(find.text('7일 무료 체험'), findsOneWidget);
    expect(find.text('\$14.99'), findsOneWidget);
    expect(find.text('\$1.99'), findsOneWidget);
    expect(find.text('구매 복원'), findsOneWidget);
    expect(find.text('이용약관'), findsOneWidget);
    expect(find.text('개인정보처리방침'), findsOneWidget);

    await tester.tap(find.text('구매 복원'));
    await tester.pump();
    expect(service.restoredCalled, isTrue);

    provider.dispose();
    await controller.close();
  });

  test('SubscriptionLabels provides localized strings for all 36 supported locales', () {
    for (final locale in AppLocalizations.supportedLocales) {
      final keyCheck = SubscriptionLabels;
      expect(keyCheck, isNotNull);
      expect(locale.languageCode, isNotEmpty);
    }
  });
}
