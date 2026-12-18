import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_mobile_ads/google_mobile_ads.dart';
import 'package:lidytalk/services/mobile_ads_service.dart';
import 'package:lidytalk/utils/device_platform.dart';

/// Compact native ad card styled to match list rows across chat/friend feeds.
class NativeFeedAd extends StatefulWidget {
  const NativeFeedAd({super.key});

  @override
  State<NativeFeedAd> createState() => _NativeFeedAdState();
}

class _NativeFeedAdState extends State<NativeFeedAd>
    with AutomaticKeepAliveClientMixin, WidgetsBindingObserver {
  NativeAd? _nativeAd;
  bool _isLoaded = false;
  bool _hasStartedLoad = false;
  bool _reloadOnResume = false;
  Brightness? _loadedBrightness;
  int _loadGeneration = 0;

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    MobileAdsService.adsDisabledNotifier.addListener(_onAdsDisabledChanged);
  }

  void _clearCurrentAd() {
    _loadGeneration++;
    final previousAd = _nativeAd;
    _nativeAd = null;
    _hasStartedLoad = false;
    if (_isLoaded && mounted) {
      setState(() {
        _isLoaded = false;
      });
    } else {
      _isLoaded = false;
    }
    previousAd?.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!mounted) return;
    if (state == AppLifecycleState.paused || state == AppLifecycleState.hidden) {
      _reloadOnResume = true;
      if (DevicePlatform.isIOS) {
        _clearCurrentAd();
      }
      return;
    }
    if (state == AppLifecycleState.resumed) {
      if (MobileAdsService.areAdsDisabled) return;
      if (_reloadOnResume || _nativeAd == null || !_isLoaded) {
        _reloadOnResume = false;
        if (DevicePlatform.isIOS) {
          _clearCurrentAd();
        }
        _hasStartedLoad = true;
        _loadedBrightness = Theme.of(context).brightness;
        _loadAd();
      }
    }
  }

  void _onAdsDisabledChanged() {
    if (!mounted) return;
    if (MobileAdsService.areAdsDisabled) {
      _loadGeneration++;
      _nativeAd?.dispose();
      _nativeAd = null;
      _hasStartedLoad = false;
      if (_isLoaded) {
        setState(() {
          _isLoaded = false;
        });
      }
    } else {
      _hasStartedLoad = false;
      _loadAd();
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MobileAdsService.areAdsDisabled) return;
    final brightness = Theme.of(context).brightness;
    if (!_hasStartedLoad || _loadedBrightness != brightness) {
      _hasStartedLoad = true;
      _loadedBrightness = brightness;
      _loadAd();
    }
  }

  Future<void> _loadAd() async {
    if (MobileAdsService.areAdsDisabled) return;
    if (!DevicePlatform.isMobile) return;
    final adUnitId = DevicePlatform.nativeAdUnitId();
    if (adUnitId.isEmpty) return;
    final generation = ++_loadGeneration;
    if (!await MobileAdsService.initialize() ||
        !mounted ||
        generation != _loadGeneration) {
      if (generation == _loadGeneration) _hasStartedLoad = false;
      return;
    }

    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final style = NativeTemplateStyle(
      templateType: TemplateType.small,
      mainBackgroundColor: colors.surfaceContainerLow,
      cornerRadius: 8,
      callToActionTextStyle: NativeTemplateTextStyle(
        textColor: colors.onPrimary,
        backgroundColor: colors.primary,
        style: NativeTemplateFontStyle.bold,
        size: 13,
      ),
      primaryTextStyle: NativeTemplateTextStyle(
        textColor: colors.onSurface,
        style: NativeTemplateFontStyle.bold,
        size: 14,
      ),
      secondaryTextStyle: NativeTemplateTextStyle(
        textColor: colors.onSurfaceVariant,
        style: NativeTemplateFontStyle.normal,
        size: 12,
      ),
      tertiaryTextStyle: NativeTemplateTextStyle(
        textColor: colors.onSurfaceVariant,
        style: NativeTemplateFontStyle.normal,
        size: 11,
      ),
    );

    final previousAd = _nativeAd;
    _nativeAd = null;
    if (_isLoaded && mounted) {
      setState(() {
        _isLoaded = false;
      });
    }
    await previousAd?.dispose();
    if (!mounted || generation != _loadGeneration) return;

    final ad = NativeAd(
      adUnitId: adUnitId,
      request: MobileAdsService.buildAdRequest(),
      nativeTemplateStyle: style,
      listener: NativeAdListener(
        onAdLoaded: (Ad loadedAd) {
          if (kDebugMode) {
            debugPrint('$NativeAd loaded.');
          }
          if (!mounted || generation != _loadGeneration) {
            loadedAd.dispose();
            return;
          }
          setState(() {
            _nativeAd = loadedAd as NativeAd;
            _isLoaded = true;
          });
        },
        onAdFailedToLoad: (Ad failedAd, LoadAdError error) {
          if (kDebugMode) {
            debugPrint('$NativeAd failedToLoad: $error');
          }
          failedAd.dispose();
          if (mounted && generation == _loadGeneration) {
            _hasStartedLoad = false;
            setState(() {
              _nativeAd = null;
              _isLoaded = false;
            });
          }
        },
      ),
    );

    _nativeAd = ad;
    await ad.load();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    MobileAdsService.adsDisabledNotifier.removeListener(_onAdsDisabledChanged);
    _nativeAd?.dispose();
    _nativeAd = null;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    if (MobileAdsService.areAdsDisabled || !_isLoaded || _nativeAd == null) {
      return const SizedBox.shrink();
    }
    final colors = Theme.of(context).colorScheme;
    final ad = _nativeAd!;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      child: Container(
        height: 112,
        decoration: BoxDecoration(
          color: colors.surfaceContainerLow,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: colors.outlineVariant.withAlpha(110)),
        ),
        clipBehavior: Clip.antiAlias,
        child: AdWidget(key: ObjectKey(ad), ad: ad),
      ),
    );
  }
}
