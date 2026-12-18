import 'dart:io';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../l10n/app_localizations.dart';

class LocaleProvider extends ChangeNotifier {
  Locale? _locale;
  static const String _localeKey = 'locale';
  static const String _useDeviceLocaleKey = 'use_device_locale';
  bool _useDeviceLocale = true; // 기본값으로 디바이스 설정 사용

  LocaleProvider() {
    // 기본값으로 영어 설정
    _locale = const Locale('en');
    
    // 설정 불러오기 시도
    _loadSettings();
  }

  Locale get locale => _locale ?? const Locale('en');
  bool get useDeviceLocale => _useDeviceLocale;
  String get localeTag => encodeLocale(locale);

  static String encodeLocale(Locale locale) {
    return locale.countryCode != null && locale.countryCode!.isNotEmpty
        ? '${locale.languageCode}_${locale.countryCode}'
        : locale.languageCode;
  }

  static Future<String> resolveSavedLocaleTag() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final useDevice = prefs.getBool(_useDeviceLocaleKey) ?? true;
      if (!useDevice) {
        final stored = prefs.getString(_localeKey);
        final parsed = _parseStoredLocale(stored);
        if (parsed != null) return encodeLocale(parsed);
      }
    } catch (_) {
      // Fall back cleanly to device locale when prefs are unavailable.
    }
    return encodeLocale(_resolveDeviceLocale());
  }

  static Locale? _parseStoredLocale(String? stored) {
    if (stored == null || stored.isEmpty) return null;
    final normalized = stored.replaceAll('-', '_');
    final parts = normalized.split('_');
    final lang = parts[0];
    if (lang.isEmpty) return null;
    final country = parts.length > 1 ? parts[1] : null;
    return country != null && country.isNotEmpty
        ? Locale(lang, country)
        : Locale(lang);
  }

  Future<void> _loadSettings() async {
    final prefs = await SharedPreferences.getInstance();
    _useDeviceLocale = prefs.getBool(_useDeviceLocaleKey) ?? true;

    if (_useDeviceLocale) {
      _setLocaleFromDevice();
    } else {
      final parsed = _parseStoredLocale(prefs.getString(_localeKey));
      if (parsed != null) {
        _locale = parsed;
      }
    }
    notifyListeners();
  }

  static Locale _resolveDeviceLocale() {
    try {
      final String deviceLocale = Platform.localeName;
      final List<String> parts = deviceLocale.split(RegExp(r'[-_.@]'));
      final rawLang = parts.isNotEmpty ? parts[0].toLowerCase() : 'en';
      final languageCode = switch (rawLang) {
        'tl' => 'fil',
        'iw' => 'he',
        'in' => 'id',
        'nb' || 'nn' => 'no',
        _ => rawLang.isEmpty ? 'en' : rawLang,
      };
      String? countryCode;
      for (var i = 1; i < parts.length; i++) {
        final token = parts[i];
        if (RegExp(r'^[A-Za-z]{2}$').hasMatch(token)) {
          countryCode = token.toUpperCase();
          break;
        }
      }

      final isSupported = AppLocalizations.supportedLocales.any(
        (locale) => locale.languageCode == languageCode,
      );

      if (isSupported) {
        if (languageCode == 'pt' && countryCode == 'BR') {
          return const Locale('pt', 'BR');
        }
        return Locale(languageCode);
      }
    } catch (_) {
      // Fall back to English below.
    }
    return const Locale('en');
  }

  // 디바이스 언어 설정에서 로케일 가져오기
  void _setLocaleFromDevice() {
    _locale = _resolveDeviceLocale();
  }

  Future<void> setLocale(Locale locale) async {
    if (_locale == locale && !_useDeviceLocale) return;

    _locale = locale;
    _useDeviceLocale = false;

    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_localeKey, encodeLocale(locale));
    await prefs.setBool(_useDeviceLocaleKey, false);

    notifyListeners();
  }

  Future<void> useDeviceSettings() async {
    _useDeviceLocale = true;
    
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_useDeviceLocaleKey, true);
    
    _setLocaleFromDevice();
    notifyListeners();
  }

  Future<void> clearLocale() async {
    _useDeviceLocale = true;
    _setLocaleFromDevice();

    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_localeKey);
    await prefs.setBool(_useDeviceLocaleKey, true);

    notifyListeners();
  }
}