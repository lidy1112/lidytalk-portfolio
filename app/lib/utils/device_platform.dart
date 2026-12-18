import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kDebugMode, kIsWeb, visibleForTesting;
import 'package:flutter/widgets.dart';

/// Resolves the device category (`phone`, `tablet`, `macos`, `windows`) and
/// responsive layout capabilities for single-session-per-category auth and UI.
class DevicePlatform {
  DevicePlatform._();

  static const double splitViewBreakpoint = 720;
  static const double formMaxWidth = 520;

  @visibleForTesting
  static String? debugDeviceTypeOverride;

  static bool get isMobile {
    if (kIsWeb) return false;
    return Platform.isAndroid || Platform.isIOS;
  }

  static bool get isDesktop {
    if (kIsWeb) return false;
    return Platform.isMacOS || Platform.isWindows || Platform.isLinux;
  }

  static bool get isMacOS => !kIsWeb && Platform.isMacOS;
  static bool get isWindows => !kIsWeb && Platform.isWindows;
  static bool get isIOS => !kIsWeb && Platform.isIOS;
  static bool get isAndroid => !kIsWeb && Platform.isAndroid;

  static String _adUnitId({
    required String androidDebug,
    required String iosDebug,
    required String androidRelease,
    required String iosRelease,
  }) {
    if (!isMobile) return '';
    if (kDebugMode) {
      return Platform.isAndroid ? androidDebug : iosDebug;
    }
    return Platform.isAndroid ? androidRelease : iosRelease;
  }

  /// Shared AdMob banner unit ID for mobile platforms; returns empty string on
  /// desktop/unsupported platforms so screens do not throw [UnsupportedError].
  static String bannerAdUnitId() => _adUnitId(
    androidDebug: 'ca-app-pub-3940256099942544/6300978111',
    iosDebug: 'ca-app-pub-3940256099942544/2934735716',
    androidRelease: 'ca-app-pub-5564767257800965/1129369942',
    iosRelease: 'ca-app-pub-5564767257800965/6204359382',
  );

  /// AdMob Native Advanced unit ID for chat list feed placements on mobile.
  static String nativeAdUnitId() => _adUnitId(
    androidDebug: 'ca-app-pub-3940256099942544/2247696110',
    iosDebug: 'ca-app-pub-3940256099942544/3986624511',
    androidRelease: 'ca-app-pub-5564767257800965/1744156927',
    iosRelease: 'ca-app-pub-5564767257800965/9066958224',
  );

  /// AdMob Interstitial unit ID shown cleanly after eligible ended calls.
  static String interstitialAdUnitId() => _adUnitId(
    androidDebug: 'ca-app-pub-3940256099942544/1033173712',
    iosDebug: 'ca-app-pub-3940256099942544/4411468910',
    androidRelease: 'ca-app-pub-5564767257800965/8117993588',
    iosRelease: 'ca-app-pub-5564767257800965/8239740523',
  );

  /// Returns whether the current viewport is wide enough for Tablet/Desktop
  /// split-pane master-detail navigation (`width >= 720`).
  static bool isTabletLayout(BuildContext context) {
    return MediaQuery.sizeOf(context).width >= splitViewBreakpoint;
  }

  /// Returns the current device's OS platform identifier for push routing.
  static String currentPlatformName() {
    if (kIsWeb) return 'web';
    if (Platform.isAndroid) return 'android';
    if (Platform.isIOS) return 'ios';
    if (Platform.isMacOS) return 'macos';
    if (Platform.isWindows) return 'windows';
    return 'android';
  }

  /// Returns one of `phone`, `tablet`, `macos`, `windows` matching backend
  /// `user_sessions.deviceType`.
  static String currentDeviceType() {
    if (debugDeviceTypeOverride != null) {
      return debugDeviceTypeOverride!;
    }
    if (kIsWeb) return 'phone';
    if (Platform.isMacOS) return 'macos';
    if (Platform.isWindows) return 'windows';

    try {
      final views = WidgetsBinding.instance.platformDispatcher.views;
      if (views.isNotEmpty) {
        final view = views.first;
        final dpr = view.devicePixelRatio > 0 ? view.devicePixelRatio : 1.0;
        final shortestSide = view.physicalSize.shortestSide / dpr;
        if (shortestSide >= 600) {
          return 'tablet';
        }
      }
    } catch (_) {
      // Fallback safely if called before WidgetsBinding initialization in unit tests.
    }
    return 'phone';
  }

  /// Returns the current device's store listing URL for user ratings & reviews.
  static String storeListingUrl() {
    if (!isMobile) return 'https://lidytalk.com';
    return Platform.isIOS
        ? 'https://apps.apple.com/app/id6744433469?action=write-review'
        : 'https://play.google.com/store/apps/details?id=com.lidy.lidytalk';
  }
}
