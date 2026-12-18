import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:google_mobile_ads/google_mobile_ads.dart';

class MobileAdsService {
  static const _trackingChannel = MethodChannel('com.lidy.lidytalk/tracking');
  static const Duration _consentTimeout = Duration(seconds: 5);
  static const Duration minCallDurationForInterstitial = Duration(seconds: 20);
  static const Duration callInterstitialCooldown = Duration(minutes: 5);

  static Future<bool>? _initialization;

  /// Whether iOS App Tracking Transparency (ATT) permission was granted
  /// (always `true` on Android).
  static bool isTrackingAuthorized = false;

  /// Notifies settings UI whether a GDPR / UMP privacy options entry point is
  /// required for the current user's region.
  static final ValueNotifier<bool> privacyOptionsRequired = ValueNotifier<bool>(
    false,
  );

  /// Notifies all ad widgets when ads are disabled for active LidyTalk Pro subscribers.
  static final ValueNotifier<bool> adsDisabledNotifier = ValueNotifier<bool>(
    false,
  );

  static bool get areAdsDisabled => adsDisabledNotifier.value;

  static void setAdsDisabled(bool disabled) {
    if (adsDisabledNotifier.value == disabled) return;
    adsDisabledNotifier.value = disabled;
    if (disabled) {
      _callInterstitialAd?.dispose();
      _callInterstitialAd = null;
      _isLoadingCallInterstitial = false;
    }
  }

  static InterstitialAd? _callInterstitialAd;
  static bool _isLoadingCallInterstitial = false;
  static DateTime? _lastCallInterstitialShownAt;

  @visibleForTesting
  static Future<bool> Function()? gatherConsentOverride;

  @visibleForTesting
  static Future<bool> Function()? requestTrackingOverride;

  @visibleForTesting
  static Future<void> Function()? initializeSdkOverride;

  @visibleForTesting
  static Future<void> Function()? showPrivacyOptionsOverride;

  @visibleForTesting
  static Future<void> Function(String adUnitId)? loadInterstitialOverride;

  @visibleForTesting
  static bool Function()? showInterstitialOverride;

  @visibleForTesting
  static DateTime Function() nowProvider = DateTime.now;

  @visibleForTesting
  static bool? isIosOverride;

  @visibleForTesting
  static bool? isAndroidOverride;

  static bool get _isIos => isIosOverride ?? (!kIsWeb && Platform.isIOS);
  static bool get _isAndroid =>
      isAndroidOverride ?? (!kIsWeb && Platform.isAndroid);

  /// Resets cached initialization and ad states for unit tests.
  @visibleForTesting
  static void resetForTest() {
    _initialization = null;
    isTrackingAuthorized = false;
    privacyOptionsRequired.value = false;
    adsDisabledNotifier.value = false;
    _callInterstitialAd?.dispose();
    _callInterstitialAd = null;
    _isLoadingCallInterstitial = false;
    _lastCallInterstitialShownAt = null;
    gatherConsentOverride = null;
    requestTrackingOverride = null;
    initializeSdkOverride = null;
    showPrivacyOptionsOverride = null;
    loadInterstitialOverride = null;
    showInterstitialOverride = null;
    nowProvider = DateTime.now;
    isIosOverride = null;
    isAndroidOverride = null;
  }

  static Future<bool> initialize() => _initialization ??= _initialize();

  static Future<bool> _initialize() async {
    try {
      if (!_isIos && !_isAndroid) {
        return false;
      }

      final canRequestAds = gatherConsentOverride != null
          ? await gatherConsentOverride!()
          : await _gatherConsent();
      if (!canRequestAds) {
        _initialization = null;
        return false;
      }

      if (_isIos) {
        if (requestTrackingOverride != null) {
          isTrackingAuthorized = await requestTrackingOverride!();
        } else {
          try {
            final authorized = await _trackingChannel.invokeMethod<bool>(
              'requestAuthorization',
            );
            isTrackingAuthorized = authorized == true;
          } catch (error) {
            debugPrint(
              'iOS ATT authorization check failed (continuing with non-personalized ads): $error',
            );
            isTrackingAuthorized = false;
          }
        }
      } else {
        isTrackingAuthorized = true;
      }

      if (initializeSdkOverride != null) {
        await initializeSdkOverride!();
      } else {
        await MobileAds.instance.initialize();
      }
      return true;
    } catch (error) {
      debugPrint('Mobile Ads initialization failed: $error');
      _initialization = null;
      return false;
    }
  }

  static Future<bool> _gatherConsent() async {
    final updateCompleter = Completer<void>();
    try {
      ConsentInformation.instance.requestConsentInfoUpdate(
        ConsentRequestParameters(),
        () {
          if (!updateCompleter.isCompleted) updateCompleter.complete();
        },
        (FormError error) {
          debugPrint('UMP consent info update failed: ${error.message}');
          if (!updateCompleter.isCompleted) updateCompleter.complete();
        },
      );
      await updateCompleter.future.timeout(_consentTimeout);

      await ConsentForm.loadAndShowConsentFormIfRequired((FormError? error) {
        if (error != null) {
          debugPrint('UMP consent form error: ${error.message}');
        }
      }).timeout(_consentTimeout);
    } catch (error) {
      debugPrint('UMP consent flow skipped/timed out: $error');
    }

    try {
      await _refreshPrivacyOptionsRequirement();
      return await ConsentInformation.instance.canRequestAds();
    } catch (error) {
      debugPrint('UMP canRequestAds check failed: $error');
      return false;
    }
  }

  static Future<void> _refreshPrivacyOptionsRequirement() async {
    try {
      final status = await ConsentInformation.instance
          .getPrivacyOptionsRequirementStatus();
      privacyOptionsRequired.value =
          status == PrivacyOptionsRequirementStatus.required;
    } catch (error) {
      debugPrint('UMP privacy options status check failed: $error');
    }
  }

  /// Presents the GDPR / UMP privacy options form so users in regulated regions
  /// can review or change ad consent choices.
  static Future<void> showPrivacyOptionsForm() async {
    if (showPrivacyOptionsOverride != null) {
      await showPrivacyOptionsOverride!();
      return;
    }
    await ConsentForm.showPrivacyOptionsForm((FormError? error) {
      if (error != null) {
        debugPrint('UMP privacy options form error: ${error.message}');
      }
    });
    await _refreshPrivacyOptionsRequirement();
  }

  /// Builds an [AdRequest] respecting iOS ATT status (`nonPersonalizedAds`
  /// when tracking permission was not granted).
  static AdRequest buildAdRequest() {
    if (_isIos && !isTrackingAuthorized) {
      return const AdRequest(nonPersonalizedAds: true);
    }
    return const AdRequest();
  }

  /// Resolves an anchored adaptive banner size for [width], falling back to
  /// standard [AdSize.banner].
  static Future<AdSize> adaptiveBannerSize(int width) async {
    if (width <= 0) return AdSize.banner;
    try {
      final adaptive =
          await AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(width);
      return adaptive ?? AdSize.banner;
    } catch (_) {
      return AdSize.banner;
    }
  }

  /// Preloads a post-call interstitial ad if initialization succeeds and no ad
  /// is currently loaded or loading.
  static Future<void> preloadCallInterstitial({required String adUnitId}) async {
    if (areAdsDisabled) return;
    if (adUnitId.isEmpty || _isLoadingCallInterstitial) return;
    if (_callInterstitialAd != null) return;
    if (!await initialize()) return;

    if (loadInterstitialOverride != null) {
      _isLoadingCallInterstitial = true;
      try {
        await loadInterstitialOverride!(adUnitId);
      } finally {
        _isLoadingCallInterstitial = false;
      }
      return;
    }

    _isLoadingCallInterstitial = true;
    await InterstitialAd.load(
      adUnitId: adUnitId,
      request: buildAdRequest(),
      adLoadCallback: InterstitialAdLoadCallback(
        onAdLoaded: (InterstitialAd ad) {
          _isLoadingCallInterstitial = false;
          _callInterstitialAd?.dispose();
          _callInterstitialAd = ad;
        },
        onAdFailedToLoad: (LoadAdError error) {
          _isLoadingCallInterstitial = false;
          debugPrint('Call InterstitialAd failed to load: $error');
        },
      ),
    );
  }

  /// Returns true when a completed call lasted at least
  /// [minCallDurationForInterstitial] and [callInterstitialCooldown] elapsed
  /// since the previous interstitial.
  static bool canShowCallInterstitial(Duration callDuration) {
    if (callDuration < minCallDurationForInterstitial) {
      return false;
    }
    final lastShown = _lastCallInterstitialShownAt;
    if (lastShown != null &&
        nowProvider().difference(lastShown) < callInterstitialCooldown) {
      return false;
    }
    return true;
  }

  /// Shows a preloaded post-call interstitial when [canShowCallInterstitial]
  /// passes and immediately schedules the next preload afterwards.
  static Future<bool> showCallInterstitialIfEligible({
    required Duration callDuration,
    required String adUnitId,
  }) async {
    if (areAdsDisabled) return false;
    if (adUnitId.isEmpty || !canShowCallInterstitial(callDuration)) {
      return false;
    }

    if (showInterstitialOverride != null) {
      final shown = showInterstitialOverride!();
      if (shown) {
        _lastCallInterstitialShownAt = nowProvider();
      }
      return shown;
    }

    final ad = _callInterstitialAd;
    if (ad == null) {
      unawaited(preloadCallInterstitial(adUnitId: adUnitId));
      return false;
    }

    _callInterstitialAd = null;
    _lastCallInterstitialShownAt = nowProvider();
    ad.fullScreenContentCallback = FullScreenContentCallback<InterstitialAd>(
      onAdDismissedFullScreenContent: (InterstitialAd closedAd) {
        closedAd.dispose();
        unawaited(preloadCallInterstitial(adUnitId: adUnitId));
      },
      onAdFailedToShowFullScreenContent: (InterstitialAd failedAd, AdError error) {
        debugPrint('Call InterstitialAd failed to show: $error');
        failedAd.dispose();
        unawaited(preloadCallInterstitial(adUnitId: adUnitId));
      },
    );
    await ad.show();
    return true;
  }
}
