abstract final class AppConfig {
  static const String baseUrl = 'https://lidytalk.com';
  static const String socketUrl = 'wss://lidytalk.com';
  static const String liveKitUrl = 'wss://api.example.com';
  static const String privacyPolicyUrl = '$baseUrl/privacy-policy-en.html';

  static String privacyPolicyUrlForLocale(String localeTag) {
    final lower = localeTag.toLowerCase();
    return lower.startsWith('ko')
        ? '$baseUrl/privacy-policy-ko.html'
        : '$baseUrl/privacy-policy-en.html';
  }

  static String termsOfServiceUrlForLocale(String localeTag) {
    final lower = localeTag.toLowerCase();
    return lower.startsWith('ko')
        ? '$baseUrl/terms-of-service-ko.html'
        : '$baseUrl/terms-of-service-en.html';
  }

  static String defaultCountryCode([String? localeName]) {
    final raw = (localeName ?? '').trim();
    final parts = raw
        .split(RegExp(r'[-_.@]'))
        .where((part) => part.isNotEmpty)
        .toList();
    for (var i = 1; i < parts.length; i++) {
      final token = parts[i].toUpperCase();
      if (RegExp(r'^[A-Z]{2}$').hasMatch(token)) {
        return token;
      }
    }
    return 'US';
  }
  static const String appStoreUrl = 'https://apps.apple.com/us/app/lidytalk/id6744433469';
  static const String playStoreUrl =
      'https://play.google.com/store/apps/details?id=com.lidy.lidytalk';
  static const String androidPackageName = 'com.lidy.lidytalk';
  static const String proMonthlyProductId = 'lidytalk_pro_monthly';
  static const String proYearlyProductId = 'lidytalk_pro_yearly';
  static const Set<String> proProductIds = {
    proMonthlyProductId,
    proYearlyProductId,
  };

  static String inviteUrl({String? userId, String? lang}) {
    final cleanId = (userId ?? '').trim().replaceFirst(RegExp(r'^@+'), '');
    final cleanLang = (lang ?? '').trim().toLowerCase();
    final params = <String, String>{
      if (cleanId.isNotEmpty) 'by': cleanId,
      if (cleanLang.isNotEmpty && cleanLang != 'en') 'lang': cleanLang,
    };
    return Uri.parse('$baseUrl/invite')
        .replace(queryParameters: params.isEmpty ? null : params)
        .toString();
  }

  static const Set<String> _legacyHosts = {
    'api.example.com',
    'www.lidytalk.com',
  };
  static final Uri _baseUri = Uri.parse('$baseUrl/');

  static String resolveUrl(String value) {
    final reference = Uri.parse(value);
    final referenceHost = reference.host.toLowerCase();
    final shouldUseCanonicalOrigin =
        _legacyHosts.contains(referenceHost) ||
        referenceHost == _baseUri.host.toLowerCase();

    if (reference.hasAuthority && shouldUseCanonicalOrigin) {
      final rawReference = reference.toString();
      final authorityPrefix = reference.hasScheme
          ? '${reference.scheme}://${reference.authority}'
          : '//${reference.authority}';
      final suffix = rawReference.substring(authorityPrefix.length);
      final separator = suffix.startsWith('/') ? '' : '/';

      return Uri.parse('$baseUrl$separator$suffix').toString();
    }

    return _baseUri.resolveUri(reference).toString();
  }
}
