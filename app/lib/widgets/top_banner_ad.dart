import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_mobile_ads/google_mobile_ads.dart';
import 'package:lidytalk/services/mobile_ads_service.dart';
import 'package:lidytalk/utils/device_platform.dart';

/// Anchored adaptive top banner ad shared across mobile screens.
class TopBannerAd extends StatefulWidget {
  const TopBannerAd({super.key});

  @visibleForTesting
  static bool? isIosOverride;

  @visibleForTesting
  static String? adUnitIdOverride;

  @visibleForTesting
  static Future<bool> Function()? initializeAdsOverride;

  @visibleForTesting
  static Future<AdSize> Function(int width)? adaptiveSizeOverride;

  @visibleForTesting
  static BannerAd Function({
    required String adUnitId,
    required AdSize size,
    required AdRequest request,
    required BannerAdListener listener,
  })?
  bannerFactoryOverride;

  @visibleForTesting
  static Widget Function(BannerAd ad)? adWidgetBuilderOverride;

  @visibleForTesting
  static void resetForTest() {
    isIosOverride = null;
    adUnitIdOverride = null;
    initializeAdsOverride = null;
    adaptiveSizeOverride = null;
    bannerFactoryOverride = null;
    adWidgetBuilderOverride = null;
  }

  @override
  State<TopBannerAd> createState() => _TopBannerAdState();
}

class _TopBannerAdState extends State<TopBannerAd> with WidgetsBindingObserver {
  BannerAd? _bannerAd;
  bool _isLoaded = false;
  bool _reloadOnResume = false;
  int? _requestedWidth;
  int _loadGeneration = 0;
  int _retryCount = 0;
  Timer? _retryTimer;

  bool get _isIosPlatform => TopBannerAd.isIosOverride ?? DevicePlatform.isIOS;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    MobileAdsService.adsDisabledNotifier.addListener(_onAdsDisabledChanged);
  }

  void _clearCurrentAd({bool invalidatePending = true}) {
    if (invalidatePending) {
      _loadGeneration++;
    }
    _retryTimer?.cancel();
    _retryTimer = null;
    _requestedWidth = null;
    final previousAd = _bannerAd;
    _bannerAd = null;
    if (_isLoaded && mounted) {
      setState(() {
        _isLoaded = false;
      });
    } else {
      _isLoaded = false;
    }
    previousAd?.dispose();
  }

  void _onAdsDisabledChanged() {
    if (!mounted) return;
    if (MobileAdsService.areAdsDisabled) {
      _reloadOnResume = false;
      _retryCount = 0;
      _clearCurrentAd();
    } else {
      _loadForCurrentWidth(forceReload: true);
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!mounted) return;
    if (state == AppLifecycleState.paused || state == AppLifecycleState.hidden) {
      _reloadOnResume = true;
      // On iOS, WKWebView inside GADBannerView can have its WebContent process
      // terminated while backgrounded, rendering a solid black rectangle on return.
      // Dispose the stale platform view before resume and load a fresh ad on return.
      if (_isIosPlatform) {
        _clearCurrentAd();
      }
      return;
    }

    if (state == AppLifecycleState.resumed) {
      if (MobileAdsService.areAdsDisabled) return;
      if (_reloadOnResume || _bannerAd == null || !_isLoaded) {
        _reloadOnResume = false;
        _retryCount = 0;
        if (_isIosPlatform) {
          _clearCurrentAd();
        }
        _loadForCurrentWidth(forceReload: true);
      }
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _loadForCurrentWidth();
  }

  Future<void> _loadForCurrentWidth({bool forceReload = false}) async {
    if (MobileAdsService.areAdsDisabled) return;
    final lifecycle = WidgetsBinding.instance.lifecycleState;
    if (lifecycle == AppLifecycleState.paused ||
        lifecycle == AppLifecycleState.hidden ||
        lifecycle == AppLifecycleState.detached) {
      _reloadOnResume = true;
      return;
    }

    final adUnitId = TopBannerAd.adUnitIdOverride ?? DevicePlatform.bannerAdUnitId();
    if (adUnitId.isEmpty) return;
    if (TopBannerAd.adUnitIdOverride == null && !DevicePlatform.isMobile) return;

    final width = MediaQuery.sizeOf(context).width.truncate();
    if (width <= 0 || (!forceReload && width == _requestedWidth)) return;
    _requestedWidth = width;
    _retryTimer?.cancel();
    _retryTimer = null;
    final generation = ++_loadGeneration;

    final initialized = await (TopBannerAd.initializeAdsOverride?.call() ??
        MobileAdsService.initialize());
    if (!initialized || !mounted || generation != _loadGeneration) {
      if (generation == _loadGeneration) _requestedWidth = null;
      return;
    }
    final size = await (TopBannerAd.adaptiveSizeOverride?.call(width) ??
        MobileAdsService.adaptiveBannerSize(width));
    if (!mounted || generation != _loadGeneration) return;

    final previousAd = _bannerAd;
    _bannerAd = null;
    if (_isLoaded && mounted) {
      setState(() {
        _isLoaded = false;
      });
    }
    await previousAd?.dispose();
    if (!mounted || generation != _loadGeneration) return;

    final listener = BannerAdListener(
      onAdLoaded: (Ad loadedAd) {
        if (kDebugMode) {
          debugPrint('$BannerAd loaded (${size.width}x${size.height}).');
        }
        if (!mounted || generation != _loadGeneration) {
          loadedAd.dispose();
          return;
        }
        _retryCount = 0;
        setState(() {
          _bannerAd = loadedAd as BannerAd;
          _isLoaded = true;
        });
      },
      onAdFailedToLoad: (Ad failedAd, LoadAdError error) {
        if (kDebugMode) {
          debugPrint('$BannerAd failedToLoad: $error');
        }
        failedAd.dispose();
        if (mounted && generation == _loadGeneration) {
          _requestedWidth = null;
          setState(() {
            _bannerAd = null;
            _isLoaded = false;
          });
          if (!MobileAdsService.areAdsDisabled && _retryCount < 2) {
            _retryCount++;
            _retryTimer?.cancel();
            _retryTimer = Timer(const Duration(seconds: 2), () {
              if (!mounted || generation != _loadGeneration) return;
              _loadForCurrentWidth(forceReload: true);
            });
          }
        }
      },
    );

    final ad = TopBannerAd.bannerFactoryOverride != null
        ? TopBannerAd.bannerFactoryOverride!(
            adUnitId: adUnitId,
            size: size,
            request: MobileAdsService.buildAdRequest(),
            listener: listener,
          )
        : BannerAd(
            adUnitId: adUnitId,
            request: MobileAdsService.buildAdRequest(),
            size: size,
            listener: listener,
          );

    _bannerAd = ad;
    await ad.load();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    MobileAdsService.adsDisabledNotifier.removeListener(_onAdsDisabledChanged);
    _retryTimer?.cancel();
    _retryTimer = null;
    _bannerAd?.dispose();
    _bannerAd = null;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (MobileAdsService.areAdsDisabled || !_isLoaded || _bannerAd == null) {
      return const SizedBox.shrink();
    }
    final ad = _bannerAd!;
    return Container(
      alignment: Alignment.center,
      width: ad.size.width.toDouble(),
      height: ad.size.height.toDouble(),
      child: TopBannerAd.adWidgetBuilderOverride?.call(ad) ??
          AdWidget(key: ObjectKey(ad), ad: ad),
    );
  }
}
