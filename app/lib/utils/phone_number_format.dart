import 'dart:io' show Platform;

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/widgets.dart';
import 'package:lidytalk/utils/feature_labels.dart';

/// Converts a country dial code + domestic phone digits into E.164 for Firebase Auth.
String toFirebaseE164Phone({
  required String countryCode,
  required String nationalNumber,
}) {
  final countryDigits = countryCode.replaceAll(RegExp(r'\D'), '');
  final nationalDigits = nationalNumber.replaceAll(RegExp(r'\D'), '');
  if (countryDigits.isEmpty || nationalDigits.isEmpty) return '';

  final e164NationalNumber = nationalDigits.replaceFirst(RegExp(r'^0+'), '');
  if (e164NationalNumber.isEmpty) return '';
  return '+$countryDigits$e164NationalNumber';
}

/// Resolves the two-letter ISO country code from the device locale (defaults to `KR`).
String defaultPhoneCountryIsoCode() {
  if (kIsWeb) return 'KR';
  final localeParts = Platform.localeName.split(RegExp(r'[_-]'));
  final region = localeParts.length > 1 ? localeParts.last.toUpperCase() : 'KR';
  return region.length == 2 ? region : 'KR';
}

String firebasePhoneErrorMessage(
  FirebaseAuthException error, {
  BuildContext? context,
}) {
  final code = error.code.toLowerCase();
  final message = error.message ?? '';
  if (code == 'billing-not-enabled' ||
      message.toUpperCase().contains('BILLING_NOT_ENABLED')) {
    return context != null
        ? FeatureLabels.text(context, 'phoneBillingDisabled')
        : 'Phone verification billing is not enabled in Firebase.';
  }
  if (code == 'too-many-requests') {
    return context != null
        ? FeatureLabels.text(context, 'phoneTooManyRequests')
        : 'Too many requests. Please try again shortly.';
  }
  if (code == 'invalid-verification-code') {
    return context != null
        ? FeatureLabels.text(context, 'phoneInvalidVerificationCode')
        : 'Invalid verification code. Please check and try again.';
  }
  return error.message ?? error.code;
}
