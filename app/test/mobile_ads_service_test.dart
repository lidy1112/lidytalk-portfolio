import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/services/mobile_ads_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  tearDown(() {
    MobileAdsService.resetForTest();
  });

  test(
    'iOS still initializes MobileAds with non-personalized ads when ATT is denied',
    () async {
      MobileAdsService.isIosOverride = true;
      MobileAdsService.isAndroidOverride = false;
      MobileAdsService.gatherConsentOverride = () async => true;
      MobileAdsService.requestTrackingOverride = () async => false;
      var sdkInitCount = 0;
      MobileAdsService.initializeSdkOverride = () async {
        sdkInitCount++;
      };

      final initialized = await MobileAdsService.initialize();
      expect(initialized, isTrue);
      expect(sdkInitCount, 1);
      expect(MobileAdsService.isTrackingAuthorized, isFalse);
      expect(MobileAdsService.buildAdRequest().nonPersonalizedAds, isTrue);
    },
  );

  test(
    'iOS uses personalized ad requests when ATT authorization is granted',
    () async {
      MobileAdsService.isIosOverride = true;
      MobileAdsService.isAndroidOverride = false;
      MobileAdsService.gatherConsentOverride = () async => true;
      MobileAdsService.requestTrackingOverride = () async => true;
      MobileAdsService.initializeSdkOverride = () async {};

      final initialized = await MobileAdsService.initialize();
      expect(initialized, isTrue);
      expect(MobileAdsService.isTrackingAuthorized, isTrue);
      expect(MobileAdsService.buildAdRequest().nonPersonalizedAds, isNot(true));
    },
  );

  test('Android initializes MobileAds and enables standard ad requests', () async {
    MobileAdsService.isIosOverride = false;
    MobileAdsService.isAndroidOverride = true;
    MobileAdsService.gatherConsentOverride = () async => true;
    MobileAdsService.initializeSdkOverride = () async {};

    final initialized = await MobileAdsService.initialize();
    expect(initialized, isTrue);
    expect(MobileAdsService.isTrackingAuthorized, isTrue);
    expect(MobileAdsService.buildAdRequest().nonPersonalizedAds, isNot(true));
  });

  test(
    'Skips MobileAds initialization when UMP consent denies ad requests and allows retry',
    () async {
      MobileAdsService.isIosOverride = false;
      MobileAdsService.isAndroidOverride = true;
      var consentResult = false;
      var sdkInitCount = 0;
      MobileAdsService.gatherConsentOverride = () async => consentResult;
      MobileAdsService.initializeSdkOverride = () async {
        sdkInitCount++;
      };

      expect(await MobileAdsService.initialize(), isFalse);
      expect(sdkInitCount, 0);

      consentResult = true;
      expect(await MobileAdsService.initialize(), isTrue);
      expect(sdkInitCount, 1);
    },
  );

  test(
    'Post-call interstitial enforces minimum call duration and 5-minute cooldown',
    () async {
      var now = DateTime(2026, 12, 10, 21, 0, 0);
      var shownCount = 0;
      MobileAdsService.nowProvider = () => now;
      MobileAdsService.showInterstitialOverride = () {
        shownCount++;
        return true;
      };

      // Too short (< 20s)
      final shortShown = await MobileAdsService.showCallInterstitialIfEligible(
        callDuration: const Duration(seconds: 19),
        adUnitId: 'test-unit',
      );
      expect(shortShown, isFalse);
      expect(shownCount, 0);

      // Eligible (>= 20s)
      final firstShown = await MobileAdsService.showCallInterstitialIfEligible(
        callDuration: const Duration(seconds: 25),
        adUnitId: 'test-unit',
      );
      expect(firstShown, isTrue);
      expect(shownCount, 1);

      // Within 5-minute cooldown -> blocked
      now = now.add(const Duration(minutes: 4, seconds: 59));
      final cooledShown = await MobileAdsService.showCallInterstitialIfEligible(
        callDuration: const Duration(seconds: 40),
        adUnitId: 'test-unit',
      );
      expect(cooledShown, isFalse);
      expect(shownCount, 1);

      // After 5-minute cooldown -> allowed
      now = now.add(const Duration(seconds: 2));
      final secondShown = await MobileAdsService.showCallInterstitialIfEligible(
        callDuration: const Duration(seconds: 40),
        adUnitId: 'test-unit',
      );
      expect(secondShown, isTrue);
      expect(shownCount, 2);
    },
  );
}
