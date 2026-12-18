import 'dart:async';

import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/services/mobile_ads_service.dart';
import 'package:lidytalk/services/subscription_service.dart';

class SubscriptionProvider extends ChangeNotifier {
  SubscriptionProvider({
    SubscriptionService? service,
    bool listenToStoreStream = true,
    this.restoreTimeout = const Duration(seconds: 5),
  }) : _service = service ?? SubscriptionService() {
    if (listenToStoreStream) {
      _attachPurchaseStream();
    }
  }

  final SubscriptionService _service;
  final Duration restoreTimeout;
  StreamSubscription<List<PurchaseDetails>>? _purchaseSubscription;
  Timer? _restoreTimer;
  AuthProvider? _authProvider;
  bool _disposed = false;

  bool _isPro = false;
  String? _proPlan;
  String? _proPlatform;
  String? _proExpiresAt;
  bool _proAutoRenew = false;
  bool _autoTranslateEnabled = false;

  bool _storeAvailable = false;
  bool _isLoadingProducts = false;
  bool _isPurchasing = false;
  String? _errorCode;
  String? _lastVerifiedEvent;
  Map<String, ProductDetails> _productsById = {};

  bool get isPro {
    if (_proExpiresAt != null && _proExpiresAt!.isNotEmpty) {
      final parsed = DateTime.tryParse(_proExpiresAt!);
      if (parsed != null) {
        return parsed.toUtc().isAfter(DateTime.now().toUtc());
      }
    }
    return _isPro;
  }

  String? get proPlan => isPro ? _proPlan : null;
  String? get proPlatform => isPro ? _proPlatform : null;
  String? get proExpiresAt => _proExpiresAt;
  bool get proAutoRenew => isPro && _proAutoRenew;
  bool get autoTranslateEnabled => _autoTranslateEnabled;
  bool get autoTranslateActive => isPro && _autoTranslateEnabled;

  bool get storeAvailable => _storeAvailable;
  bool get isLoadingProducts => _isLoadingProducts;
  bool get isPurchasing => _isPurchasing;
  String? get errorCode => _errorCode;
  String? get lastVerifiedEvent => _lastVerifiedEvent;

  ProductDetails? productFor(String productId) => _productsById[productId];

  String displayPrice(String productId, String fallbackPrice) {
    final storePrice = _productsById[productId]?.price;
    if (storePrice != null && storePrice.trim().isNotEmpty) {
      return storePrice;
    }
    return fallbackPrice;
  }

  void _attachPurchaseStream() {
    try {
      _purchaseSubscription = _service.purchaseStream.listen(
        _onPurchaseUpdates,
        onError: (Object error) {
          debugPrint('[SubscriptionProvider] purchaseStream error: $error');
          _isPurchasing = false;
          _errorCode = 'proPurchaseFailed';
          _notifySafely();
        },
      );
    } catch (e) {
      debugPrint('[SubscriptionProvider] purchaseStream unavailable: $e');
    }
  }

  void clearLastVerifiedEvent() {
    _lastVerifiedEvent = null;
  }

  void _notifySafely() {
    if (_disposed) return;
    if (SchedulerBinding.instance.schedulerPhase ==
        SchedulerPhase.persistentCallbacks) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!_disposed) notifyListeners();
      });
      return;
    }
    notifyListeners();
  }

  void syncWithAuth(AuthProvider auth) {
    _authProvider = auth;
    if (auth.status == AuthStatus.unauthenticated) {
      _lastVerifiedEvent = null;
      _errorCode = null;
      _applyStatus(
        isPro: false,
        proPlan: null,
        proPlatform: null,
        proExpiresAt: null,
        proAutoRenew: false,
        autoTranslateEnabled: false,
        deferNotify: true,
      );
      return;
    }
    syncFromUserProfile(auth.userProfile, deferNotify: true);
  }

  void syncFromUserProfile(UserProfile? profile, {bool deferNotify = false}) {
    if (profile == null) return;
    _applyStatus(
      isPro: profile.hasActivePro,
      proPlan: profile.proPlan,
      proPlatform: profile.proPlatform,
      proExpiresAt: profile.proExpiresAt,
      proAutoRenew: profile.proAutoRenew == true,
      autoTranslateEnabled: profile.autoTranslateEnabled == true,
      deferNotify: deferNotify,
    );
  }

  Future<void> loadStoreCatalog() async {
    if (_isLoadingProducts) return;
    _isLoadingProducts = true;
    _errorCode = null;
    _notifySafely();
    try {
      final available = await _service.isStoreAvailable();
      _storeAvailable = available;
      if (available) {
        final products = await _service.loadProducts();
        _productsById = {for (final item in products) item.id: item};
        if (_productsById.isEmpty) {
          _errorCode = 'proStoreUnavailable';
        }
      } else {
        _productsById = {};
        _errorCode = 'proStoreUnavailable';
      }
    } catch (e) {
      debugPrint('[SubscriptionProvider] loadStoreCatalog failed: $e');
      _storeAvailable = false;
      _errorCode = 'proStoreUnavailable';
    } finally {
      _isLoadingProducts = false;
      _notifySafely();
    }
  }

  Future<void> refreshStatus() async {
    try {
      final dto = await _service.fetchStatus();
      if (dto != null) {
        _applyDto(dto);
      } else {
        MobileAdsService.setAdsDisabled(isPro);
      }
    } catch (e) {
      debugPrint('[SubscriptionProvider] refreshStatus failed: $e');
      MobileAdsService.setAdsDisabled(isPro);
    }
  }

  Future<bool> purchasePlan(String productId) async {
    _errorCode = null;
    _lastVerifiedEvent = null;

    if (!_productsById.containsKey(productId)) {
      await loadStoreCatalog();
    }

    final product = _productsById[productId];
    if (!_storeAvailable || product == null) {
      _errorCode = 'proStoreUnavailable';
      _notifySafely();
      return false;
    }

    _isPurchasing = true;
    _notifySafely();
    try {
      final launched = await _service.buySubscription(product);
      if (!launched) {
        _isPurchasing = false;
        _errorCode = 'proPurchaseFailed';
        _notifySafely();
      }
      return launched;
    } catch (e) {
      debugPrint('[SubscriptionProvider] purchasePlan failed: $e');
      _isPurchasing = false;
      _errorCode = 'proPurchaseFailed';
      _notifySafely();
      return false;
    }
  }

  Future<void> restorePurchases() async {
    _restoreTimer?.cancel();
    _errorCode = null;
    _lastVerifiedEvent = null;
    if (!await _service.isStoreAvailable()) {
      _errorCode = 'proStoreUnavailable';
      _notifySafely();
      return;
    }
    _isPurchasing = true;
    _notifySafely();
    try {
      await _service.restorePurchases();
      if (_isPurchasing) {
        _restoreTimer = Timer(restoreTimeout, () {
          if (_isPurchasing) {
            _isPurchasing = false;
            _errorCode = 'proNothingToRestore';
            _notifySafely();
          }
        });
      }
    } catch (e) {
      debugPrint('[SubscriptionProvider] restorePurchases failed: $e');
      _restoreTimer?.cancel();
      _isPurchasing = false;
      _errorCode = 'proPurchaseFailed';
      _notifySafely();
    }
  }

  Future<void> setAutoTranslate(bool enabled) async {
    final previous = _autoTranslateEnabled;
    _autoTranslateEnabled = enabled;
    _notifySafely();
    try {
      final dto = await _service.setAutoTranslate(enabled);
      _applyDto(dto);
      await _authProvider?.refreshUserProfile();
    } catch (e) {
      debugPrint('[SubscriptionProvider] setAutoTranslate failed: $e');
      _autoTranslateEnabled = previous;
      _notifySafely();
    }
  }

  Future<void> _onPurchaseUpdates(List<PurchaseDetails> purchases) async {
    if (purchases.isNotEmpty) {
      _restoreTimer?.cancel();
    }
    for (final purchase in purchases) {
      try {
        if (purchase.status == PurchaseStatus.pending) {
          _isPurchasing = true;
          _notifySafely();
          continue;
        }

        if (purchase.status == PurchaseStatus.error) {
          _isPurchasing = false;
          _errorCode = 'proPurchaseFailed';
          await _service.completePurchase(purchase);
          _notifySafely();
          continue;
        }

        if (purchase.status == PurchaseStatus.canceled) {
          _isPurchasing = false;
          await _service.completePurchase(purchase);
          _notifySafely();
          continue;
        }

        if (purchase.status == PurchaseStatus.purchased ||
            purchase.status == PurchaseStatus.restored) {
          if (AppConfig.proProductIds.contains(purchase.productID)) {
            final isRestore = purchase.status == PurchaseStatus.restored;
            final dto = await _service.verifyPurchase(
              purchase: purchase,
              isRestore: isRestore,
            );
            _applyDto(dto);
            if (isPro) {
              _lastVerifiedEvent = isRestore ? 'proRestored' : 'proActivated';
            } else if (isRestore) {
              _errorCode = 'proNothingToRestore';
            }
            await _authProvider?.refreshUserProfile();
          }
          await _service.completePurchase(purchase);
          _isPurchasing = false;
          _notifySafely();
        }
      } catch (e) {
        debugPrint('[SubscriptionProvider] Failed handling purchase ${purchase.productID}: $e');
        _isPurchasing = false;
        _errorCode = 'proPurchaseFailed';
        _notifySafely();
      }
    }
  }

  void _applyDto(SubscriptionStatusDto dto) {
    _applyStatus(
      isPro: dto.isPro,
      proPlan: dto.proPlan,
      proPlatform: dto.proPlatform,
      proExpiresAt: dto.proExpiresAt,
      proAutoRenew: dto.proAutoRenew,
      autoTranslateEnabled: dto.autoTranslateEnabled,
    );
  }

  void _applyStatus({
    required bool isPro,
    required String? proPlan,
    required String? proPlatform,
    required String? proExpiresAt,
    required bool proAutoRenew,
    required bool autoTranslateEnabled,
    bool deferNotify = false,
  }) {
    final changed =
        _isPro != isPro ||
        _proPlan != proPlan ||
        _proPlatform != proPlatform ||
        _proExpiresAt != proExpiresAt ||
        _proAutoRenew != proAutoRenew ||
        _autoTranslateEnabled != autoTranslateEnabled;
    _isPro = isPro;
    _proPlan = proPlan;
    _proPlatform = proPlatform;
    _proExpiresAt = proExpiresAt;
    _proAutoRenew = proAutoRenew;
    _autoTranslateEnabled = autoTranslateEnabled;
    MobileAdsService.setAdsDisabled(this.isPro);
    if (changed) {
      if (deferNotify) {
        _notifySafely();
      } else {
        _notifySafely();
      }
    }
  }

  @visibleForTesting
  void setEntitlementForTest({
    required bool isPro,
    bool autoTranslateEnabled = false,
    String? proPlan,
    String? proExpiresAt,
  }) {
    _applyStatus(
      isPro: isPro,
      proPlan: proPlan ?? (isPro ? AppConfig.proMonthlyProductId : null),
      proPlatform: isPro ? 'apple' : null,
      proExpiresAt: proExpiresAt,
      proAutoRenew: isPro,
      autoTranslateEnabled: autoTranslateEnabled,
    );
  }

  @override
  void dispose() {
    _disposed = true;
    _restoreTimer?.cancel();
    _purchaseSubscription?.cancel();
    super.dispose();
  }
}
