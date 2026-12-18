import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:in_app_purchase_android/in_app_purchase_android.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/services/auth_service.dart';

class SubscriptionStatusDto {
  final bool isPro;
  final String? proPlan;
  final String? proPlatform;
  final String? proExpiresAt;
  final bool proAutoRenew;
  final bool autoTranslateEnabled;

  const SubscriptionStatusDto({
    required this.isPro,
    this.proPlan,
    this.proPlatform,
    this.proExpiresAt,
    required this.proAutoRenew,
    required this.autoTranslateEnabled,
  });

  factory SubscriptionStatusDto.fromJson(Map<String, dynamic> json) {
    return SubscriptionStatusDto(
      isPro: json['isPro'] == true,
      proPlan: json['proPlan'] as String?,
      proPlatform: json['proPlatform'] as String?,
      proExpiresAt: json['proExpiresAt'] as String?,
      proAutoRenew: json['proAutoRenew'] == true,
      autoTranslateEnabled: json['autoTranslateEnabled'] == true,
    );
  }
}

class SubscriptionService {
  SubscriptionService({
    InAppPurchase? inAppPurchase,
    AuthService? authService,
  }) : _inAppPurchaseOverride = inAppPurchase,
       _authService = authService;

  final InAppPurchase? _inAppPurchaseOverride;
  final AuthService? _authService;

  InAppPurchase get _iap => _inAppPurchaseOverride ?? InAppPurchase.instance;
  AuthService get _auth => _authService ?? AuthService();

  Stream<List<PurchaseDetails>> get purchaseStream => _iap.purchaseStream;

  Future<bool> isStoreAvailable() async {
    if (kIsWeb) return false;
    if (!Platform.isIOS && !Platform.isAndroid && _inAppPurchaseOverride == null) {
      return false;
    }
    try {
      return await _iap.isAvailable();
    } catch (_) {
      return false;
    }
  }

  Future<List<ProductDetails>> loadProducts() async {
    final available = await isStoreAvailable();
    if (!available) return const [];
    final response = await _iap.queryProductDetails(AppConfig.proProductIds);
    return response.productDetails;
  }

  Future<bool> buySubscription(ProductDetails product) async {
    if (!kIsWeb && Platform.isAndroid && product is GooglePlayProductDetails) {
      final offerToken = selectBestOfferToken(product);
      final param = GooglePlayPurchaseParam(
        productDetails: product,
        offerToken: offerToken,
      );
      return _iap.buyNonConsumable(purchaseParam: param);
    }
    final param = PurchaseParam(productDetails: product);
    return _iap.buyNonConsumable(purchaseParam: param);
  }

  /// Prefers a free-trial introductory offer on Google Play when available.
  static String? selectBestOfferToken(GooglePlayProductDetails product) {
    final offers = product.productDetails.subscriptionOfferDetails;
    if (offers == null || offers.isEmpty) {
      return product.offerToken;
    }
    for (final offer in offers) {
      final phases = offer.pricingPhases;
      if (phases.any((phase) => phase.priceAmountMicros == 0)) {
        return offer.offerIdToken;
      }
    }
    return product.offerToken ?? offers.first.offerIdToken;
  }

  Future<void> restorePurchases() => _iap.restorePurchases();

  Future<void> completePurchase(PurchaseDetails purchase) async {
    if (purchase.pendingCompletePurchase) {
      await _iap.completePurchase(purchase);
    }
  }

  Future<SubscriptionStatusDto?> fetchStatus() async {
    final response = await _auth.dio.get<Map<String, dynamic>>('/subscriptions/status');
    final data = response.data;
    if (data == null) return null;
    return SubscriptionStatusDto.fromJson(data);
  }

  Future<SubscriptionStatusDto> verifyPurchase({
    required PurchaseDetails purchase,
    required bool isRestore,
  }) async {
    final store = (!kIsWeb && Platform.isIOS) ||
            purchase.verificationData.source == 'app_store'
        ? 'apple'
        : 'google';
    final verificationData = purchase.verificationData.serverVerificationData.isNotEmpty
        ? purchase.verificationData.serverVerificationData
        : purchase.verificationData.localVerificationData;
    final txId = (purchase.purchaseID?.isNotEmpty ?? false)
        ? purchase.purchaseID!
        : 'tx_${DateTime.now().millisecondsSinceEpoch}';

    final response = await _auth.dio.post<Map<String, dynamic>>(
      '/subscriptions/verify',
      data: {
        'store': store,
        'productId': purchase.productID,
        'transactionId': txId,
        'verificationData': verificationData,
        if (store == 'google') 'packageName': AppConfig.androidPackageName,
        'isRestore': isRestore,
      },
    );
    return SubscriptionStatusDto.fromJson(response.data!);
  }

  Future<SubscriptionStatusDto> setAutoTranslate(bool enabled) async {
    final response = await _auth.dio.patch<Map<String, dynamic>>(
      '/users/me/auto-translate',
      data: {'enabled': enabled},
    );
    return SubscriptionStatusDto.fromJson(response.data!);
  }
}
